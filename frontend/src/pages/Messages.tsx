// frontend/src/pages/student/Messages.tsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Search,
  Plus,
  Send,
  ChevronLeft,
  MoreHorizontal,
  MessageCircle,
  Image as ImageIcon,
} from "lucide-react";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import { Link } from "react-router-dom";
import {
  fetchUserConversations,
  fetchConversationMessages,
  sendPrivateMessageApi,
  type ConversationSummary,
  type ConversationMessage,
} from "../services/conversation.service";
import { getCurrentUser, type AuthUser } from "../services/auth.service";
import {
  getSocket,
  joinConversationSocket,
  leaveConversationSocket,
  markConversationReadSocket,
  emitTypingStart,
  emitTypingStop,
} from "../services/socket";
import { useSearchParams } from "react-router-dom";
import { resolveCountry } from "../lib/country";
import { usePresenceStatusMap, type PresenceStatus } from "../services/presence";
import { subscribeToConversationUnreadCounts } from "../services/privateUnread.service";

// Helper to format timestamps
function formatMessageTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatConversationDate(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) {
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getDay()];
  }
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

// ============================================================
// CONVERSATION LIST ITEM
// ============================================================
interface ConversationListItemProps {
  conversation: ConversationSummary;
  presenceStatus: PresenceStatus;
  unreadCount: number;
  isSelected: boolean;
  onClick: () => void;
}

function ConversationListItem({
  conversation,
  presenceStatus,
  unreadCount,
  isSelected,
  onClick,
}: ConversationListItemProps) {
  const other = conversation.otherParticipant;
  const name = other?.username || "Unknown User";
  // Use the backend-provided profile image; the shared avatar handles fallback.
  const avatarUrl = other?.profileImage ?? undefined;
  // Resolve full country name (e.g. "India") → 2-letter ISO code + flag URL
  const countryInfo = resolveCountry(other?.country);
  const showFlag = countryInfo.known;

  const lastMsgText = conversation.lastMessage
    ? conversation.lastMessage.content || (conversation.lastMessage.hasAttachment ? "📷 Image" : "")
    : "No messages yet";

  const date = conversation.lastMessage?.createdAt
    ? new Date(conversation.lastMessage.createdAt)
    : new Date(conversation.updatedAt);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        flex w-full items-center gap-4 border-b border-border px-5 py-4 text-left transition-colors
        ${isSelected ? "bg-primary/10" : "hover:bg-primary/5"}
      `}
    >
      <AvatarWithFlag
        userId={other?.id}
        username={other?.username}
        avatarUrl={avatarUrl}
        countryCode={countryInfo.code}
        countryFlagUrl={countryInfo.flagUrl}
        isOnline={presenceStatus === "online"}
        size="lg"
        showCountryFlag={showFlag}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-base font-semibold text-text-primary">
                {name}
              </p>
              <span
                aria-label={presenceStatus === "online" ? "Online" : "Offline"}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-1.5 py-0.5"
              >
                <span className="text-[9px] font-medium text-text-secondary">
                  {presenceStatus === "online" ? "Online" : "Offline"}
                </span>
              </span>
            </div>
          </div>
          <span className="shrink-0 text-xs text-text-muted">
            {formatConversationDate(date)}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="truncate text-sm text-text-secondary">
            {lastMsgText}
          </p>
          {unreadCount > 0 && (
            <span className="flex min-w-[20px] shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-text-primary">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ============================================================
// CONVERSATION LIST
// ============================================================
interface ConversationListProps {
  conversations: ConversationSummary[];
  selectedId: string | null;
  isLoading: boolean;
  error: string | null;
  onSelect: (id: string) => void;
}

function ConversationListSkeleton() {
  return (
    <div className="animate-pulse space-y-0">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-5 py-4">
          <div className="h-12 w-12 shrink-0 rounded-full bg-surface-muted" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-surface-muted" />
              <div className="h-3 w-10 rounded bg-surface-muted" />
            </div>
            <div className="h-3 w-40 rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ConversationList({
  conversations,
  selectedId,
  isLoading,
  error,
  onSelect,
}: ConversationListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [conversationUnreadCounts, setConversationUnreadCounts] = useState(
    new Map<string, number>(),
  );
  const otherUserIds = conversations
    .map((conversation) => conversation.otherParticipant?.id)
    .filter((userId): userId is string => Boolean(userId));
  const presenceByUserId = usePresenceStatusMap(otherUserIds);

  useEffect(
    () =>
      subscribeToConversationUnreadCounts((counts) => {
        setConversationUnreadCounts(counts);
      }),
    [],
  );

  const filteredConversations = conversations.filter((conv) => {
    const name = conv.otherParticipant?.username?.toLowerCase() || "";
    const lastMsg = conv.lastMessage?.content?.toLowerCase() || "";
    const q = searchQuery.toLowerCase();
    return name.includes(q) || lastMsg.includes(q);
  });

  return (
    <aside className="flex h-full min-h-0 w-full min-w-0 flex-col border-r border-border bg-surface md:w-[400px] md:shrink-0">
      {/* Header */}
      <div className="border-b border-border px-5 py-5">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold text-text-primary">Messages</h1>
          <button
            type="button"
            className="rounded-md p-2 text-text-secondary hover:bg-primary/10 hover:text-primary transition-colors"
            aria-label="New message"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-border bg-surface-muted pl-9 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Conversation List */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-surface">
        {isLoading ? (
          <ConversationListSkeleton />
        ) : error ? (
          <div className="flex h-full items-center justify-center px-4 text-center">
            <div>
              <p className="text-sm font-medium text-danger">{error}</p>
              <p className="mt-1 text-xs text-text-muted">Pull to refresh or reload the page</p>
            </div>
          </div>
        ) : filteredConversations.length > 0 ? (
          filteredConversations.map((conversation) => (
            <ConversationListItem
              key={conversation.id}
              conversation={conversation}
              unreadCount={
                conversationUnreadCounts.get(conversation.id) ?? 0
              }
              presenceStatus={
                conversation.otherParticipant?.id
                  ? presenceByUserId[conversation.otherParticipant.id] ?? "offline"
                  : "offline"
              }
              isSelected={selectedId === conversation.id}
              onClick={() => onSelect(conversation.id)}
            />
          ))
        ) : (
          <div className="flex h-full items-center justify-center px-4 text-center">
            <div>
              <p className="text-text-secondary">No conversations found</p>
              <p className="mt-1 text-sm text-text-muted">
                {searchQuery
                  ? "Try a different search term"
                  : "Start a new conversation with a language partner"}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}


// ============================================================
// MESSAGE THREAD
// ============================================================
interface MessageThreadProps {
  conversation: ConversationSummary;
  messages: ConversationMessage[];
  currentUserId: string | null;
  otherParticipantIsTyping: boolean;
  onSendMessage: (content: string, file?: File) => Promise<void>;
  onBack: () => void;
  onTypingStart: () => void;
  onTypingStop: () => void;
}

function MessageThread({
  conversation,
  messages,
  currentUserId,
  otherParticipantIsTyping,
  onSendMessage,
  onBack,
  onTypingStart,
  onTypingStop,
}: MessageThreadProps) {
  const [messageInput, setMessageInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Debounce refs for typing events
  const typingDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const other = conversation.otherParticipant;
  const name = other?.username || "Unknown";
  // Use the backend-provided profile image; the shared avatar handles fallback.
  const avatarUrl = other?.profileImage ?? undefined;
  // Resolve full country name (e.g. "India") → 2-letter ISO code + flag URL
  const countryInfo = resolveCountry(other?.country);
  const showFlag = countryInfo.known;

  // Ensure typing state is cleaned up when the component unmounts
  useEffect(() => {
    return () => {
      if (isTypingRef.current) {
        onTypingStop();
        isTypingRef.current = false;
      }
      if (typingDebounceRef.current) {
        clearTimeout(typingDebounceRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /**
   * Handle message input changes.
   * Emits typing-start on first keystroke (debounced) and schedules a
   * typing-stop after 1 s of inactivity.
   */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setMessageInput(value);

    if (value.length > 0) {
      // Start typing indicator on first keystroke after silence
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        onTypingStart();
      }
      // Reset the stop debounce
      if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
      typingDebounceRef.current = setTimeout(() => {
        if (isTypingRef.current) {
          isTypingRef.current = false;
          onTypingStop();
        }
      }, 1000);
    } else {
      // Input was cleared — stop immediately
      if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
      if (isTypingRef.current) {
        isTypingRef.current = false;
        onTypingStop();
      }
    }
  };

  const handleSend = async () => {
    if ((!messageInput.trim() && !selectedFile) || isSending) return;
    // Stop typing indicator before sending
    if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingStop();
    }
    try {
      setIsSending(true);
      await onSendMessage(messageInput.trim(), selectedFile || undefined);
      setMessageInput("");
      setSelectedFile(null);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-surface">
      {/* Chat Header */}
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <button
          type="button"
          onClick={onBack}
          className="md:hidden rounded-lg p-1 text-text-secondary hover:bg-primary/10"
          aria-label="Back to conversations"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <Link
          to={`/profile/${other?.id || ""}`}
          className="flex items-center gap-3 min-w-0 flex-1 hover:opacity-80 transition-opacity"
        >
          <AvatarWithFlag
            userId={other?.id}
            username={other?.username}
            avatarUrl={avatarUrl}
            countryCode={countryInfo.code}
            countryFlagUrl={countryInfo.flagUrl}
            size="lg"
            showCountryFlag={showFlag}
          />

          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-text-primary">
              {name}
            </p>
            {otherParticipantIsTyping ? (
              <p className="flex items-center gap-1 text-xs text-secondary">
                <span>{name} is typing</span>
                <span className="flex gap-px">
                  <span
                    className="inline-block h-1 w-1 animate-bounce rounded-full bg-secondary"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="inline-block h-1 w-1 animate-bounce rounded-full bg-secondary"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="inline-block h-1 w-1 animate-bounce rounded-full bg-secondary"
                    style={{ animationDelay: "300ms" }}
                  />
                </span>
              </p>
            ) : (
              <p className="text-xs text-text-secondary">
                Learning {other?.learningLanguage || "Languages"}
              </p>
            )}
          </div>
        </Link>

        <button
          type="button"
          className="rounded-lg p-1.5 text-text-secondary hover:bg-primary/10 hover:text-primary transition-colors"
          aria-label="More options"
        >
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="min-h-0 flex-1 overflow-y-auto hide-scrollbar bg-background px-5 py-5">
        {messages.length > 0 ? (
          <div className="space-y-4">
            {messages.map((message) => {
              const isCurrentUser = message.senderId === currentUserId;
              return (
                <div
                  key={message.id}
                  className={`flex ${isCurrentUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`
                      max-w-[70%] rounded-lg px-4 py-2.5
                      ${
                        isCurrentUser
                          ? "bg-primary text-text-primary"
                          : "bg-surface text-text-primary shadow-sm border border-border"
                      }
                    `}
                  >
                    {message.attachment && (
                      <div className="mb-2">
                        {message.attachment.url ? (
                          <>
                            <img
                              src={message.attachment.url}
                              alt="Attachment"
                              className="max-h-60 max-w-full rounded-md object-contain border border-white/10 bg-black/5"
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.style.display = "none";
                                const fallback = target.parentElement?.querySelector(
                                  "[data-image-fallback]",
                                ) as HTMLElement | null;
                                if (fallback) {
                                  fallback.style.display = "flex";
                                }
                              }}
                            />
                            <div
                              data-image-fallback
                              className="hidden rounded-md border border-dashed border-border bg-surface-muted px-3 py-2 text-xs text-text-muted"
                            >
                              Image unavailable
                            </div>
                          </>
                        ) : null}
                      </div>
                    )}
                    {message.content && (
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {message.content}
                      </p>
                    )}
                    <p
                      className={`mt-1 text-[10px] ${
                        isCurrentUser ? "text-text-primary/70 text-right" : "text-text-muted"
                      }`}
                    >
                      {formatMessageTime(new Date(message.createdAt))}
                      {/*
                        Seen indicator appears ONLY on messages sent by the current user.
                        The recipient NEVER sees a Seen indicator on messages they received.
                      */}
                      {isCurrentUser && (
                        <span>
                          {message.isSeen ? " • Seen" : " • Sent"}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-center">
            <div>
              <p className="text-text-secondary">No messages yet</p>
              <p className="mt-1 text-sm text-text-muted">
                Start a conversation with {name}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Message Composer */}
      <div className="shrink-0 border-t border-border bg-surface px-5 py-4">
        {selectedFile && (
          <div className="mb-2 flex items-center justify-between rounded-lg bg-surface-muted px-3 py-1.5 text-xs text-text-secondary">
            <span className="truncate">📎 {selectedFile.name}</span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="ml-2 text-text-muted hover:text-text-primary"
            >
              ×
            </button>
          </div>
        )}
        <div className="flex items-center gap-3">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg p-2 text-text-secondary hover:bg-surface-muted hover:text-text-primary transition-colors"
            title="Attach image"
          >
            <ImageIcon className="h-5 w-5" />
          </button>

          <input
            type="text"
            placeholder={`Message ${name}...`}
            value={messageInput}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            className="flex-1 rounded-lg border border-border bg-surface-muted px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={(!messageInput.trim() && !selectedFile) || isSending}
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-text-primary transition-all hover:bg-primary-hover hover:shadow-lg hover:shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

// ============================================================
// EMPTY STATE
// ============================================================
function EmptyState() {
  return (
    <section className="flex h-full flex-1 items-center justify-center bg-surface">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 border border-primary/20">
          <MessageCircle className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-xl font-semibold text-text-primary">
          Select a conversation
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Choose a conversation to start messaging.
        </p>
      </div>
    </section>
  );
}

// ============================================================
// MAIN MESSAGES PAGE
// ============================================================
export default function MessagesPage() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState<string | null>(null);

  // conversationId of the conversation where the OTHER participant is currently typing
  const [typingConversationId, setTypingConversationId] = useState<string | null>(null);

  const activeConversationIdRef = useRef<string | null>(null);
  const currentUserIdRef = useRef<string | null>(null);
  const [searchParams] = useSearchParams();

  // Auto-select conversation from URL query param (?conversationId=...)
  // This enables the Chat button on the Connections page to deep-link here.
  useEffect(() => {
    const paramId = searchParams.get("conversationId");
    if (paramId) {
      setSelectedId(paramId);
    }
    // Only run once on mount — intentionally omitting searchParams from deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Load (or reload) the full conversation list from the backend. */
  const loadConversations = useCallback(async () => {
    setConversationsLoading(true);
    setConversationsError(null);
    try {
      const res = await fetchUserConversations();
      setConversations(res.conversations || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load conversations";
      setConversationsError(msg);
      console.error("Failed to load conversations:", err);
    } finally {
      setConversationsLoading(false);
    }
  }, []);

  useEffect(() => {
    activeConversationIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    currentUserIdRef.current = currentUser?.id ?? null;
  }, [currentUser]);

  // Load current authenticated user profile
  useEffect(() => {
    getCurrentUser()
      .then((user) => setCurrentUser(user))
      .catch(() => {});
  }, []);

  // Load conversations list on mount
  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // When selected conversation changes:
  // 1. Leave previous conversation room
  // 2. Join new conversation room
  // 3. Load messages
  // 4. Once messages are displayed, trigger markConversationReadSocket
  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }

    const conversationId = selectedId;
    joinConversationSocket(conversationId);

    fetchConversationMessages(conversationId)
      .then((res) => {
        const msgs = res.messages || [];
        setMessages(msgs);

        // Find latest eligible message received from other participant
        const latestReceived = [...msgs]
          .reverse()
          .find((m) => m.senderId !== currentUserIdRef.current);

        if (latestReceived) {
          // Notify backend that conversation messages are displayed
          markConversationReadSocket(conversationId, latestReceived.id);
        }
      })
      .catch((err) => {
        console.error("Failed to load conversation messages:", err);
      });

    return () => {
      leaveConversationSocket(conversationId);
    };
  }, [selectedId]);

  // Real-time Socket.IO listeners
  useEffect(() => {
    const socket = getSocket();

    const handleConversationMessage = (data: { message?: ConversationMessage }) => {
      const msg = data?.message;
      if (!msg) return;

      // Update conversation list item's lastMessage and timestamp
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === msg.conversationId);

        if (!exists) {
          // Brand-new conversation arrived via socket (e.g. just created by Say Hi).
          // We don't have the full summary data here, so reload the list.
          void fetchUserConversations()
            .then((res) => setConversations(res.conversations || []))
            .catch(() => {});
          return prev;
        }

        return prev.map((c) => {
          if (c.id === msg.conversationId) {
            return {
              ...c,
              lastMessage: {
                id: msg.id,
                senderId: msg.senderId,
                content: msg.content,
                createdAt: msg.createdAt,
                hasAttachment: Boolean(msg.attachment),
              },
              updatedAt: msg.createdAt,
            };
          }
          return c;
        });
      });

      // If this message belongs to the actively open conversation
      if (activeConversationIdRef.current === msg.conversationId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });

        // If displayed and received from the other user, emit read receipt immediately
        if (msg.senderId !== currentUserIdRef.current) {
          markConversationReadSocket(msg.conversationId, msg.id);
        }
      }
    };

    const handleConversationRead = (data: {
      conversationId: string;
      readerId: string;
      lastReadMessageId: string;
    }) => {
      // Delivered strictly to the original sender of the messages!
      if (activeConversationIdRef.current === data.conversationId) {
        setMessages((prev) => {
          const targetIndex = prev.findIndex((m) => m.id === data.lastReadMessageId);
          return prev.map((m, idx) => {
            // Update seen indicator only for messages sent by the current user
            if (m.senderId === currentUserIdRef.current) {
              if (targetIndex !== -1 && idx <= targetIndex) {
                return { ...m, isSeen: true };
              } else if (m.id === data.lastReadMessageId) {
                return { ...m, isSeen: true };
              }
            }
            return m;
          });
        });
      }
    };

    // Typing indicator handlers — show indicator only in the active conversation
    const onSocketTypingStart = (data: { conversationId?: string; userId?: string }) => {
      const convId = data?.conversationId;
      if (!convId) return;
      // Only show the indicator if this event is for the active conversation
      if (activeConversationIdRef.current === convId) {
        setTypingConversationId(convId);
      }
    };

    const onSocketTypingStop = (data: { conversationId?: string }) => {
      const convId = data?.conversationId;
      if (!convId) return;
      setTypingConversationId((prev) => (prev === convId ? null : prev));
    };

    socket.on("conversation:message", handleConversationMessage);
    socket.on("conversation:read", handleConversationRead);
    socket.on("private-chat:typing-start", onSocketTypingStart);
    socket.on("private-chat:typing-stop", onSocketTypingStop);

    return () => {
      socket.off("conversation:message", handleConversationMessage);
      socket.off("conversation:read", handleConversationRead);
      socket.off("private-chat:typing-start", onSocketTypingStart);
      socket.off("private-chat:typing-stop", onSocketTypingStop);
    };
  }, []);

  const handleSendMessage = useCallback(
    async (content: string, file?: File) => {
      if (!selectedId) return;
      const res = await sendPrivateMessageApi(selectedId, content, file);
      if (res?.message) {
        const sentMsg = res.message;
        setMessages((prev) => {
          if (prev.some((m) => m.id === sentMsg.id)) return prev;
          return [...prev, sentMsg];
        });
      }
    },
    [selectedId],
  );

  /** Emit typing-start for the currently active conversation. */
  const handleTypingStart = useCallback(() => {
    if (selectedId) emitTypingStart(selectedId);
  }, [selectedId]);

  /** Emit typing-stop for the currently active conversation. */
  const handleTypingStop = useCallback(() => {
    if (selectedId) emitTypingStop(selectedId);
  }, [selectedId]);

  // Clear the typing indicator whenever the active conversation changes
  useEffect(() => {
    setTypingConversationId(null);
  }, [selectedId]);

  // When URL param conversationId doesn't exist in the loaded list
  // (e.g. just created via Say Hi), reload the list once.
  useEffect(() => {
    if (!selectedId || conversationsLoading) return;
    const found = conversations.some((c) => c.id === selectedId);
    if (!found) {
      void loadConversations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, conversationsLoading]);

  const selectedConversation = conversations.find((c) => c.id === selectedId);

  // Whether the OTHER participant is currently typing in the selected conversation
  const otherParticipantIsTyping =
    selectedId !== null && typingConversationId === selectedId;

  return (
    <div className="h-[calc(100dvh-4rem)] overflow-hidden bg-background md:h-screen">
      <div className="relative z-10 h-full min-h-0 min-w-0">
        {/* Desktop: Two-panel layout */}
        <div className="hidden h-full min-h-0 min-w-0 md:flex">
          <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            isLoading={conversationsLoading}
            error={conversationsError}
            onSelect={(id) => setSelectedId(id)}
          />

          {selectedConversation ? (
            <MessageThread
              conversation={selectedConversation}
              messages={messages}
              currentUserId={currentUser?.id ?? null}
              otherParticipantIsTyping={otherParticipantIsTyping}
              onSendMessage={handleSendMessage}
              onBack={() => setSelectedId(null)}
              onTypingStart={handleTypingStart}
              onTypingStop={handleTypingStop}
            />
          ) : (
            <EmptyState />
          )}
        </div>

        {/* Mobile: Single panel with navigation */}
        <div className="flex h-full min-h-0 min-w-0 md:hidden">
          {selectedConversation ? (
            <MessageThread
              conversation={selectedConversation}
              messages={messages}
              currentUserId={currentUser?.id ?? null}
              otherParticipantIsTyping={otherParticipantIsTyping}
              onSendMessage={handleSendMessage}
              onBack={() => setSelectedId(null)}
              onTypingStart={handleTypingStart}
              onTypingStop={handleTypingStop}
            />
          ) : (
            <ConversationList
              conversations={conversations}
              selectedId={selectedId}
              isLoading={conversationsLoading}
              error={conversationsError}
              onSelect={(id) => setSelectedId(id)}
            />
          )}
        </div>
      </div>
    </div>
  );
}