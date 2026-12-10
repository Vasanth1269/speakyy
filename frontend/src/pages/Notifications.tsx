"use client";

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  Check,
  Mic,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
  MessageCircle,
} from "lucide-react";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import {
  acceptFriendRequest,
  getReceivedFriendRequests,
  rejectFriendRequest,
  type ReceivedFriendRequest,
} from "../services/friend.service";
import {
  deleteNotification,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  subscribeToUnreadNotificationCount,
  type NotificationRecord,
} from "../services/notification.service";
import { getSocket } from "../services/socket";

const COUNTRY_CODE_MAP: Record<string, string> = {
  "united states": "us",
  usa: "us",
  "united kingdom": "gb",
  uk: "gb",
  canada: "ca",
  australia: "au",
  india: "in",
  japan: "jp",
  "south korea": "kr",
  korea: "kr",
  china: "cn",
  france: "fr",
  germany: "de",
  spain: "es",
  italy: "it",
  brazil: "br",
  mexico: "mx",
  "south africa": "za",
  nigeria: "ng",
  egypt: "eg",
  "saudi arabia": "sa",
  turkey: "tr",
  russia: "ru",
  netherlands: "nl",
};

function resolveCountry(country: string | null): {
  code: string;
  flagUrl: string;
} {
  if (!country || !country.trim()) {
    return { code: "UN", flagUrl: "https://flagcdn.com/w40/un.png" };
  }
  const trimmed = country.trim();
  if (trimmed.length === 2) {
    const code = trimmed.toLowerCase();
    return {
      code: code.toUpperCase(),
      flagUrl: `https://flagcdn.com/w40/${code}.png`,
    };
  }
  const code = COUNTRY_CODE_MAP[trimmed.toLowerCase()] ?? "un";
  return {
    code: code.toUpperCase(),
    flagUrl: `https://flagcdn.com/w40/${code}.png`,
  };
}

function formatTime(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";

  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d`;
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

interface FriendRequestItemProps {
  request: ReceivedFriendRequest;
  processing: boolean;
  onAccept: (request: ReceivedFriendRequest) => void;
  onReject: (request: ReceivedFriendRequest) => void;
}

function FriendRequestItem({
  request,
  processing,
  onAccept,
  onReject,
}: FriendRequestItemProps) {
  const sender = request.sender;
  const country = resolveCountry(sender?.country ?? null);

  return (
    <div className="flex items-start gap-4 border-b border-border px-4 py-4 md:px-6 md:py-5">
      <AvatarWithFlag
        userId={sender?.id}
        username={sender?.username}
        avatarUrl={sender?.profile_image ?? undefined}
        countryCode={country.code}
        countryFlagUrl={country.flagUrl}
        size="md"
        showCountryFlag={Boolean(sender?.country)}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-text-primary">
            {sender?.username ?? "User"}
          </span>
          {sender?.country && (
            <span className="text-xs text-text-muted">{sender.country}</span>
          )}
        </div>
        <p className="mt-0.5 text-sm text-text-secondary">
          Sent you a friend request.
        </p>
        <span className="text-xs text-text-muted">
          {formatTime(request.created_at)}
        </span>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10">
            <UserPlus className="h-3.5 w-3.5 text-primary" />
          </div>
          <button
            disabled={processing}
            onClick={() => onAccept(request)}
            className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted"
          >
            <Check className="h-3 w-3" />
            {processing ? "Processing…" : "Accept"}
          </button>
          <button
            disabled={processing}
            onClick={() => onReject(request)}
            aria-label={`Reject friend request from ${sender?.username ?? "user"}`}
            className="flex items-center gap-1 rounded-md bg-surface-muted px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-border hover:text-text-primary disabled:cursor-not-allowed disabled:text-text-muted"
          >
            <X className="h-3 w-3" />
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}

interface SystemNotificationItemProps {
  notification: NotificationRecord;
  processingRead: boolean;
  processingDelete: boolean;
  onRead: (notification: NotificationRecord) => void;
  onDelete: (notification: NotificationRecord) => void;
  onOpen: (notification: NotificationRecord) => void;
}

function SystemNotificationItem({
  notification,
  processingRead,
  processingDelete,
  onRead,
  onDelete,
  onOpen,
}: SystemNotificationItemProps) {
  const sender = notification.sender;
  const country = resolveCountry(sender?.country ?? null);
  const canNavigate =
    Boolean(notification.reference_id) &&
    (notification.type === "say_hi" || notification.type === "room_created");

  return (
    <div
      className={`flex items-start gap-4 border-b border-border px-4 py-4 transition-colors md:px-6 md:py-5 ${
        notification.is_read ? "hover:bg-primary/5" : "bg-primary/5"
      }`}
    >
      {sender ? (
        <AvatarWithFlag
          userId={sender.id}
          username={sender.username}
          avatarUrl={sender.profile_image ?? undefined}
          countryCode={country.code}
          countryFlagUrl={country.flagUrl}
          size="md"
          showCountryFlag={Boolean(sender.country)}
        />
      ) : (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary/10">
          <Bell className="h-5 w-5 text-secondary" />
        </div>
      )}

      <button
        type="button"
        disabled={!canNavigate}
        onClick={() => onOpen(notification)}
        className="min-w-0 flex-1 text-left disabled:cursor-default"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-text-primary">
            {sender?.username ?? notification.title ?? "Notification"}
          </span>
          {!notification.is_read && (
            <span className="h-2 w-2 rounded-full bg-primary" />
          )}
        </div>
        <p className="mt-0.5 text-sm text-text-secondary">
          {notification.message}
        </p>
        <span className="text-xs text-text-muted">
          {formatTime(notification.created_at)}
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        {notification.type === "say_hi" && (
          <MessageCircle className="h-4 w-4 text-primary" />
        )}
        {notification.type === "room_created" && (
          <Mic className="h-4 w-4 text-primary" />
        )}
        {!notification.is_read && (
          <button
            type="button"
            disabled={processingRead}
            onClick={() => onRead(notification)}
            className="rounded-md p-1.5 text-text-muted hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed"
            aria-label="Mark notification as read"
          >
            <Check className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          disabled={processingDelete}
          onClick={() => onDelete(notification)}
          className="rounded-md p-1.5 text-text-muted hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed"
          aria-label="Delete notification"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<ReceivedFriendRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingRequestIds, setProcessingRequestIds] = useState<Set<string>>(new Set());
  const [processingReadIds, setProcessingReadIds] = useState<Set<string>>(new Set());
  const [processingDeleteIds, setProcessingDeleteIds] = useState<Set<string>>(new Set());
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [friendRequests, systemNotifications, count] = await Promise.all([
        getReceivedFriendRequests(),
        fetchNotifications(),
        fetchUnreadNotificationCount(),
      ]);
      setRequests(friendRequests);
      setNotifications(systemNotifications);
      setUnreadCount(count);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
    const unsubscribeUnread = subscribeToUnreadNotificationCount(setUnreadCount);

    const socket = getSocket();
    const handleNewNotification = (notification: NotificationRecord) => {
      if (!notification?.id) return;
      setNotifications((previous) => {
        if (previous.some((item) => item.id === notification.id)) return previous;
        return [notification, ...previous];
      });
    };
    const handleNewFriendRequest = () => {
      void getReceivedFriendRequests()
        .then(setRequests)
        .catch((err: unknown) => {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to refresh friend requests",
          );
        });
    };
    socket.on("notification:new", handleNewNotification);
    socket.on("friend-request:new", handleNewFriendRequest);

    return () => {
      unsubscribeUnread();
      socket.off("notification:new", handleNewNotification);
      socket.off("friend-request:new", handleNewFriendRequest);
    };
  }, []);

  const refreshUnreadCount = async (completedAction: string) => {
    try {
      setUnreadCount(await fetchUnreadNotificationCount());
    } catch (err: unknown) {
      const detail =
        err instanceof Error ? err.message : "Unknown error";
      setError(`${completedAction}, but unread count could not be refreshed: ${detail}`);
    }
  };

  const setRequestProcessing = (requestId: string, processing: boolean) => {
    setProcessingRequestIds((previous) => {
      const next = new Set(previous);
      if (processing) next.add(requestId);
      else next.delete(requestId);
      return next;
    });
  };

  const handleAccept = async (request: ReceivedFriendRequest) => {
    if (processingRequestIds.has(request.id)) return;
    setRequestProcessing(request.id, true);
    setError(null);
    try {
      await acceptFriendRequest(request.id);
      setRequests((previous) => previous.filter((item) => item.id !== request.id));
      await refreshUnreadCount("Friend request accepted");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to accept friend request");
    } finally {
      setRequestProcessing(request.id, false);
    }
  };

  const handleReject = async (request: ReceivedFriendRequest) => {
    if (processingRequestIds.has(request.id)) return;
    setRequestProcessing(request.id, true);
    setError(null);
    try {
      await rejectFriendRequest(request.id);
      setRequests((previous) => previous.filter((item) => item.id !== request.id));
      await refreshUnreadCount("Friend request rejected");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to reject friend request");
    } finally {
      setRequestProcessing(request.id, false);
    }
  };

  const handleMarkRead = async (notification: NotificationRecord) => {
    if (processingReadIds.has(notification.id) || notification.is_read) return;
    setProcessingReadIds((previous) => new Set(previous).add(notification.id));
    setError(null);
    try {
      const updated = await markNotificationAsRead(notification.id);
      setNotifications((previous) =>
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );
      await refreshUnreadCount("Notification marked as read");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to mark notification as read");
    } finally {
      setProcessingReadIds((previous) => {
        const next = new Set(previous);
        next.delete(notification.id);
        return next;
      });
    }
  };

  const handleMarkAll = async () => {
    if (isMarkingAll) return;
    setIsMarkingAll(true);
    setError(null);
    try {
      await markAllNotificationsAsRead();
      setNotifications((previous) =>
        previous.map((item) =>
          item.is_read
            ? item
            : {
                ...item,
                is_read: true,
                read_at: new Date().toISOString(),
                expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
              },
        ),
      );
      await refreshUnreadCount("Notifications marked as read");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to mark notifications as read");
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleDelete = async (notification: NotificationRecord) => {
    if (processingDeleteIds.has(notification.id)) return;
    setProcessingDeleteIds((previous) => new Set(previous).add(notification.id));
    setError(null);
    try {
      await deleteNotification(notification.id);
      setNotifications((previous) =>
        previous.filter((item) => item.id !== notification.id),
      );
      await refreshUnreadCount("Notification deleted");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete notification");
    } finally {
      setProcessingDeleteIds((previous) => {
        const next = new Set(previous);
        next.delete(notification.id);
        return next;
      });
    }
  };

  const handleOpen = (notification: NotificationRecord) => {
    if (notification.type === "say_hi" && notification.reference_id) {
      navigate(`/messages?conversationId=${notification.reference_id}`);
    } else if (notification.type === "room_created" && notification.reference_id) {
      navigate(`/rooms/${notification.reference_id}`);
    }
  };

  const totalUnread = unreadCount;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[800px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-text-primary sm:text-3xl">
            Notifications
          </h1>
          <div className="flex items-center gap-2">
            {totalUnread > 0 && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-text-primary">
                {totalUnread} new
              </span>
            )}
            {notifications.some((item) => !item.is_read) && (
              <button
                type="button"
                disabled={isMarkingAll}
                onClick={() => void handleMarkAll()}
                className="text-xs text-primary hover:text-primary-hover disabled:cursor-not-allowed disabled:text-text-muted"
              >
                {isMarkingAll ? "Marking…" : "Mark all read"}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              onClick={() => void loadNotifications()}
              className="inline-flex items-center gap-1.5 text-text-primary hover:text-primary-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="divide-y divide-border">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="flex items-start gap-4 px-4 py-4 md:px-6 md:py-5 animate-pulse"
              >
                <div className="h-11 w-11 shrink-0 rounded-full bg-surface-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-28 rounded bg-surface-muted" />
                  <div className="h-3 w-44 rounded bg-surface-muted" />
                  <div className="h-7 w-36 rounded bg-surface-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : requests.length === 0 && notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 rounded-full bg-secondary/10 p-4">
              <Bell className="h-8 w-8 text-secondary" />
            </div>
            <p className="text-base font-semibold text-text-primary">
              No notifications
            </p>
            <p className="mt-1 text-sm text-text-muted">
              You're all caught up!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {requests.map((request) => (
              <FriendRequestItem
                key={`friend-request-${request.id}`}
                request={request}
                processing={processingRequestIds.has(request.id)}
                onAccept={handleAccept}
                onReject={handleReject}
              />
            ))}
            {notifications.map((notification) => (
              <SystemNotificationItem
                key={notification.id}
                notification={notification}
                processingRead={processingReadIds.has(notification.id)}
                processingDelete={processingDeleteIds.has(notification.id)}
                onRead={handleMarkRead}
                onDelete={handleDelete}
                onOpen={handleOpen}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
