import type { Server as HttpServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";
import { parseCookie } from "cookie";
import {
  AuthenticationError,
  getAuthenticatedUser,
  refreshUserSession,
} from "../services/auth.service.js";
import { supabaseAdmin } from "../lib/supabase.js";
import { markConversationAsRead } from "../services/conversation.service.js";
import { getPrivateMessageUnreadState } from "../services/privateMessage.service.js";
import { getAllowedFrontendOrigins } from "../lib/cors.js";

const accessTokenCookie = "speake_access_token";
const refreshTokenCookie = "speake_refresh_token";

let io: SocketIOServer | null = null;

// Map user ID to Set of active socket IDs
const userSockets = new Map<string, Set<string>>();

// ---------------------------------------------------------------------------
// Typing indicator state — ephemeral, never written to PostgreSQL
// ---------------------------------------------------------------------------

// typingSocketsByConversation[conversationId][userId] = Set<socketId>
// Tracks which socket IDs are actively typing in a conversation for a given user.
const typingSocketsByConversation = new Map<string, Map<string, Set<string>>>();

// Per-socket typing timeout handles: typingTimeouts[socketId][conversationId]
const typingTimeouts = new Map<string, Map<string, ReturnType<typeof setTimeout>>>();

/** Server-side inactivity timeout before the typing indicator is auto-cleared. */
const TYPING_TIMEOUT_MS = 3000;

/**
 * Look up the other participant in a conversation.
 * Returns their userId, or null when the socket's user is not a participant.
 */
async function getOtherParticipantId(
  conversationId: string,
  userId: string,
): Promise<string | null> {
  const { data: conv, error } = await supabaseAdmin
    .from("conversations")
    .select("id, user_one_id, user_two_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (error || !conv) return null;

  if (conv.user_one_id === userId) return conv.user_two_id as string;
  if (conv.user_two_id === userId) return conv.user_one_id as string;
  return null;
}

/**
 * Register a socket as actively typing in the given conversation.
 * Returns true when this is the first typing socket for this user in this
 * conversation (i.e. a typing-start event should be delivered to the other
 * participant).
 */
function markSocketTyping(
  conversationId: string,
  userId: string,
  socketId: string,
): boolean {
  if (!typingSocketsByConversation.has(conversationId)) {
    typingSocketsByConversation.set(conversationId, new Map());
  }
  const byUser = typingSocketsByConversation.get(conversationId)!;

  const wasEmpty = !byUser.has(userId) || byUser.get(userId)!.size === 0;

  if (!byUser.has(userId)) {
    byUser.set(userId, new Set());
  }
  byUser.get(userId)!.add(socketId);

  return wasEmpty;
}

/**
 * Unregister a socket from typing in the given conversation.
 * Returns true when this was the last typing socket for this user in this
 * conversation (i.e. a typing-stop event should be delivered to the other
 * participant).
 */
function unmarkSocketTyping(
  conversationId: string,
  userId: string,
  socketId: string,
): boolean {
  const byUser = typingSocketsByConversation.get(conversationId);
  if (!byUser) return false;

  const set = byUser.get(userId);
  if (!set) return false;

  set.delete(socketId);

  if (set.size === 0) {
    byUser.delete(userId);
    if (byUser.size === 0) {
      typingSocketsByConversation.delete(conversationId);
    }
    return true;
  }
  return false;
}

/**
 * Clear the server-side inactivity timeout for a given socket + conversation.
 */
function clearTypingTimeout(socketId: string, conversationId: string): void {
  const byConv = typingTimeouts.get(socketId);
  if (!byConv) return;
  const handle = byConv.get(conversationId);
  if (handle !== undefined) {
    clearTimeout(handle);
    byConv.delete(conversationId);
  }
  if (byConv.size === 0) {
    typingTimeouts.delete(socketId);
  }
}

/**
 * Reset (or start) the server-side inactivity timeout for a given socket +
 * conversation. When the timeout fires the user is treated as stopped typing.
 */
function resetTypingTimeout(
  socketId: string,
  conversationId: string,
  userId: string,
  otherParticipantId: string,
): void {
  clearTypingTimeout(socketId, conversationId);

  const handle = setTimeout(() => {
    const wasLast = unmarkSocketTyping(conversationId, userId, socketId);
    clearTypingTimeout(socketId, conversationId);
    if (wasLast) {
      emitTypingStop(otherParticipantId, { conversationId, userId });
    }
  }, TYPING_TIMEOUT_MS);

  if (!typingTimeouts.has(socketId)) {
    typingTimeouts.set(socketId, new Map());
  }
  typingTimeouts.get(socketId)!.set(conversationId, handle);
}

/**
 * Clean up all typing state for a socket when it disconnects or leaves a
 * conversation. Emits stop events to affected participants as needed.
 */
function cleanupSocketTypingState(
  socketId: string,
  userId: string,
  conversationId?: string,
): void {
  const byConv = typingTimeouts.get(socketId);
  const conversationsToClean: string[] = conversationId
    ? [conversationId]
    : byConv
      ? Array.from(byConv.keys())
      : [];

  for (const convId of conversationsToClean) {
    clearTypingTimeout(socketId, convId);
    const wasLast = unmarkSocketTyping(convId, userId, socketId);
    if (wasLast && io) {
      // Fire-and-forget: look up the other participant and emit a stop event.
      void (async () => {
        try {
          const { data: conv } = await supabaseAdmin
            .from("conversations")
            .select("user_one_id, user_two_id")
            .eq("id", convId)
            .maybeSingle();
          if (!conv) return;
          const otherId =
            conv.user_one_id === userId ? conv.user_two_id : conv.user_one_id;
          if (otherId) {
            emitTypingStop(otherId as string, { conversationId: convId, userId });
          }
        } catch {
          // Best-effort cleanup — do not throw
        }
      })();
    }
  }
}

export function getIO(): SocketIOServer {
  if (!io) {
    throw new Error("Socket.IO server has not been initialized");
  }
  return io;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || getAllowedFrontendOrigins().includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin not allowed"));
      },
      credentials: true,
    },
  });

  // Authentication middleware
  io.use(async (socket: Socket, next) => {
    try {
      const rawCookie =
        socket.request.headers.cookie ?? socket.handshake.headers.cookie ?? "";
      const cookies = parseCookie(rawCookie);

      const accessToken =
        cookies[accessTokenCookie] || (socket.handshake.auth?.token as string | undefined);
      const refreshToken = cookies[refreshTokenCookie];

      if (accessToken) {
        try {
          const user = await getAuthenticatedUser(accessToken);
          socket.data.userId = user.id;
          socket.data.user = user;
          return next();
        } catch (error) {
          if (!(error instanceof AuthenticationError)) {
            return next(new Error("Authentication check failed"));
          }
        }
      }

      if (refreshToken) {
        try {
          const session = await refreshUserSession(refreshToken);
          socket.data.userId = session.user.id;
          socket.data.user = session.user;
          return next();
        } catch {
          return next(new Error("Authentication required"));
        }
      }

      return next(new Error("Authentication required"));
    } catch {
      return next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const userId = socket.data.userId as string | undefined;

    if (userId) {
      // Join targeted user room
      socket.join(`user:${userId}`);

      // Track active sockets
      const existing = userSockets.get(userId) ?? new Set<string>();
      const wasOffline = existing.size === 0;
      existing.add(socket.id);
      userSockets.set(userId, existing);

      if (wasOffline && io) {
        io.emit("presence:online", { userId });
      }
    }

    socket.on(
      "presence:get-status",
      (data: { userIds?: unknown }, callback?: (response: { users: Array<{ userId: string; status: "online" | "offline" }> }) => void) => {
        if (!userId) {
          const emptyResponse = { users: [] as Array<{ userId: string; status: "online" | "offline" }> };
          if (typeof callback === "function") callback(emptyResponse);
          socket.emit("presence:status", emptyResponse);
          return;
        }

        const requestedUserIds = normalizeRequestedPresenceUserIds(data?.userIds);
        const users: Array<{ userId: string; status: "online" | "offline" }> =
          requestedUserIds.map((requestedUserId) => {
            const status: "online" | "offline" = isUserConnected(requestedUserId)
              ? "online"
              : "offline";

            return {
              userId: requestedUserId,
              status,
            };
          });

        const response = { users };
        if (typeof callback === "function") callback(response);
        socket.emit("presence:status", response);
      },
    );

    // Client joins a live room channel
    socket.on("room:join", (data: { roomId?: string }) => {
      if (typeof data?.roomId === "string" && data.roomId.trim()) {
        socket.join(data.roomId.trim());
      }
    });

    // Client leaves a live room channel
    socket.on("room:leave", (data: { roomId?: string }) => {
      if (typeof data?.roomId === "string" && data.roomId.trim()) {
        socket.leave(data.roomId.trim());
      }
    });

    // Client joins a private conversation channel (authorizes membership)
    socket.on(
      "conversation:join",
      async (
        data: { conversationId?: string },
        callback?: (res: { success: boolean }) => void,
      ) => {
        const conversationId = data?.conversationId;
        if (typeof conversationId !== "string" || !conversationId.trim() || !userId) {
          callback?.({ success: false });
          return;
        }

        try {
          const { data: conv, error } = await supabaseAdmin
            .from("conversations")
            .select("id, user_one_id, user_two_id")
            .eq("id", conversationId.trim())
            .maybeSingle();

          if (error || !conv) {
            callback?.({ success: false });
            return;
          }

          // Authorize: only participants can join the conversation channel
          if (conv.user_one_id === userId || conv.user_two_id === userId) {
            socket.join(`conversation:${conversationId.trim()}`);
            socket.data.activeConversationId = conversationId.trim();
            callback?.({ success: true });
          } else {
            callback?.({ success: false });
          }
        } catch (err) {
          console.error("[Socket] Error joining conversation channel:", err);
          callback?.({ success: false });
        }
      },
    );

    // Client leaves a private conversation channel
    socket.on(
      "conversation:leave",
      (
        data: { conversationId?: string },
        callback?: (res: { success: boolean }) => void,
      ) => {
        if (typeof data?.conversationId === "string" && data.conversationId.trim()) {
          const trimmed = data.conversationId.trim();
          socket.leave(`conversation:${trimmed}`);
          if (socket.data.activeConversationId === trimmed) {
            socket.data.activeConversationId = undefined;
          }
        }
        callback?.({ success: true });
      },
    );

    // Client notifies that conversation messages are displayed in the active window
    socket.on(
      "conversation:read",
      async (
        data: { conversationId?: string; messageId?: string },
        callback?: (res: { success: boolean; result?: unknown }) => void,
      ) => {
        const conversationId = data?.conversationId;
        if (typeof conversationId !== "string" || !conversationId.trim() || !userId) {
          callback?.({ success: false });
          return;
        }

        const trimmedConvId = conversationId.trim();

        // Ensure connection is actively viewing this conversation
        if (socket.data.activeConversationId !== trimmedConvId) {
          callback?.({ success: false });
          return;
        }

        try {
          const result = await markConversationAsRead(
            trimmedConvId,
            userId,
            typeof data.messageId === "string" ? data.messageId.trim() : undefined,
          );

          if (result) {
            // Deliver read receipt strictly to the original sender's active connections
            emitConversationRead(result.originalSenderId, {
              conversationId: result.conversationId,
              readerId: result.readerId,
              lastReadMessageId: result.lastReadMessageId,
            });
            void emitPrivateMessageUnreadCountUpdated(
              result.readerId,
              result.conversationId,
            );
            callback?.({ success: true, result });
          } else {
            callback?.({ success: false });
          }
        } catch (err) {
          console.error("[Socket] Error handling conversation:read:", err);
          callback?.({ success: false });
        }
      },
    );

    // ------------------------------------------------------------------
    // Private-chat typing indicator events
    // ------------------------------------------------------------------

    socket.on(
      "private-chat:typing-start",
      async (data: { conversationId?: string }) => {
        const conversationId =
          typeof data?.conversationId === "string" ? data.conversationId.trim() : "";

        if (!conversationId || !userId) return;

        // Only allow typing events for the conversation the socket has joined
        if (socket.data.activeConversationId !== conversationId) return;

        try {
          const otherParticipantId = await getOtherParticipantId(
            conversationId,
            userId,
          );
          if (!otherParticipantId) return;

          const isFirstSocket = markSocketTyping(conversationId, userId, socket.id);

          // Always reset the inactivity timeout on every typing-start
          resetTypingTimeout(socket.id, conversationId, userId, otherParticipantId);

          // Only deliver the event to the other participant when this is the
          // first typing socket for this user in this conversation
          if (isFirstSocket) {
            emitTypingStart(otherParticipantId, { conversationId, userId });
          }
        } catch (err) {
          console.error("[Socket] Error handling private-chat:typing-start:", err);
        }
      },
    );

    socket.on(
      "private-chat:typing-stop",
      async (data: { conversationId?: string }) => {
        const conversationId =
          typeof data?.conversationId === "string" ? data.conversationId.trim() : "";

        if (!conversationId || !userId) return;

        clearTypingTimeout(socket.id, conversationId);

        const wasLast = unmarkSocketTyping(conversationId, userId, socket.id);

        if (wasLast) {
          try {
            const otherParticipantId = await getOtherParticipantId(
              conversationId,
              userId,
            );
            if (otherParticipantId) {
              emitTypingStop(otherParticipantId, { conversationId, userId });
            }
          } catch (err) {
            console.error("[Socket] Error handling private-chat:typing-stop:", err);
          }
        }
      },
    );

    socket.on("disconnect", () => {
      socket.data.activeConversationId = undefined;

      // Clean up all typing state for this socket
      if (userId) {
        cleanupSocketTypingState(socket.id, userId);

        const existing = userSockets.get(userId);
        if (existing) {
          existing.delete(socket.id);
          if (existing.size === 0) {
            userSockets.delete(userId);
            if (io) {
              io.emit("presence:offline", { userId });
            }
          }
        }
      }
    });
  });

  return io;
}

function normalizeRequestedPresenceUserIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const uniqueIds = new Set<string>();
  for (const entry of value) {
    if (typeof entry === "string" && entry.trim()) {
      uniqueIds.add(entry.trim());
    }
  }

  return Array.from(uniqueIds);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
}

export async function emitPrivateMessageUnreadCountUpdated(
  userId: string,
  conversationId: string,
): Promise<void> {
  try {
    const state = await getPrivateMessageUnreadState(userId, conversationId);
    emitToUser(userId, "private-message:unread-count-updated", {
      conversationId,
      totalUnreadCount: state.totalUnreadCount,
      conversationUnreadCount: state.conversationUnreadCount,
    });
  } catch (error) {
    console.error(
      "[Socket] Failed to emit private-message unread count update:",
      error,
    );
  }
}

export function emitToRoom(roomId: string, event: string, payload: unknown): void {
  if (!io) return;
  io.to(roomId).emit(event, payload);
}

export function emitToAll(event: string, payload: unknown): void {
  if (!io) return;
  io.emit(event, payload);
}

export function emitToConversation(conversationId: string, event: string, payload: unknown): void {
  if (!io) return;
  io.to(`conversation:${conversationId}`).emit(event, payload);
}

export function emitConversationMessage(
  conversationId: string,
  message: unknown,
): void {
  if (!io) return;
  // Emit to conversation channel (reaches both participants across all active tabs without duplicates)
  io.to(`conversation:${conversationId}`).emit("conversation:message", { message });
}

export function emitConversationRead(
  originalSenderId: string,
  payload: {
    conversationId: string;
    readerId: string;
    lastReadMessageId: string;
  },
): void {
  if (!io) return;
  // Deliver the read-receipt event only to the original sender's authenticated connections.
  // Do not broadcast it to the entire conversation or to unrelated users.
  io.to(`user:${originalSenderId}`).emit("conversation:read", payload);
}

/**
 * Emit a typing-start notification to a specific user.
 * Delivered via the targeted user channel — not broadcast to all conversation participants.
 */
export function emitTypingStart(
  recipientUserId: string,
  payload: { conversationId: string; userId: string },
): void {
  if (!io) return;
  io.to(`user:${recipientUserId}`).emit("private-chat:typing-start", payload);
}

/**
 * Emit a typing-stop notification to a specific user.
 * Delivered via the targeted user channel — not broadcast to all conversation participants.
 */
export function emitTypingStop(
  recipientUserId: string,
  payload: { conversationId: string; userId: string },
): void {
  if (!io) return;
  io.to(`user:${recipientUserId}`).emit("private-chat:typing-stop", payload);
}

export function isUserConnected(userId: string): boolean {
  return (userSockets.get(userId)?.size ?? 0) > 0;
}
