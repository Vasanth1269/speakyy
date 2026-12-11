import { io, Socket } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ??
  (import.meta.env.PROD
    ? "https://speakyy.onrender.com"
    : "http://localhost:5000");

let socket: Socket | null = null;

/**
 * Returns a shared Socket.IO instance configured with credentials (cookies)
 * and without storing tokens in localStorage or query params.
 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: true,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

/**
 * Emits room:join to subscribe to the room-specific channel.
 */
export function joinRoomSocket(roomId: string): void {
  const s = getSocket();
  if (s.connected) {
    s.emit("room:join", { roomId });
  } else {
    s.once("connect", () => {
      s.emit("room:join", { roomId });
    });
  }
}

/**
 * Emits room:leave to leave the room channel.
 */
export function leaveRoomSocket(roomId: string): void {
  if (socket && socket.connected) {
    socket.emit("room:leave", { roomId });
  }
}

/**
 * Disconnects and cleans up the active socket connection.
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

/**
 * Emits conversation:join to subscribe to a private conversation channel.
 */
export function joinConversationSocket(conversationId: string): void {
  const s = getSocket();
  if (s.connected) {
    s.emit("conversation:join", { conversationId });
  } else {
    s.once("connect", () => {
      s.emit("conversation:join", { conversationId });
    });
  }
}

/**
 * Emits conversation:leave to leave a private conversation channel.
 */
export function leaveConversationSocket(conversationId: string): void {
  if (socket && socket.connected) {
    socket.emit("conversation:leave", { conversationId });
  }
}

/**
 * Emits conversation:read to mark displayed messages as seen in the active conversation.
 */
export function markConversationReadSocket(
  conversationId: string,
  messageId?: string,
): void {
  if (socket && socket.connected) {
    socket.emit("conversation:read", { conversationId, messageId });
  }
}

/**
 * Emits private-chat:typing-start to notify the other participant that the
 * current user has started typing in the given conversation.
 */
export function emitTypingStart(conversationId: string): void {
  if (socket && socket.connected) {
    socket.emit("private-chat:typing-start", { conversationId });
  }
}

/**
 * Emits private-chat:typing-stop to notify the other participant that the
 * current user has stopped typing in the given conversation.
 */
export function emitTypingStop(conversationId: string): void {
  if (socket && socket.connected) {
    socket.emit("private-chat:typing-stop", { conversationId });
  }
}
