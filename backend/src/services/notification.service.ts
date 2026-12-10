import { supabaseAdmin } from "../lib/supabase.js";
import { emitToUser } from "../realtime/socket.js";

export type NotificationType = "say_hi" | "room_created";

export interface NotificationSender {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
}

export interface NotificationRecord {
  id: string;
  recipient_id: string;
  sender_id: string;
  type: NotificationType;
  title: string | null;
  message: string;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
  expires_at: string | null;
  sender: NotificationSender | null;
}

export class NotificationServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "NotificationServiceError";
  }
}

export interface CreateNotificationInput {
  recipientId: string;
  senderId: string;
  type: NotificationType;
  title?: string;
  message: string;
  referenceId?: string;
}

export async function createNotification(
    input: CreateNotificationInput,
  ): Promise<NotificationRecord | null> {
    if (input.recipientId === input.senderId) return null;

    let existingQuery = supabaseAdmin
      .from("notifications")
      .select("id")
      .eq("recipient_id", input.recipientId)
      .eq("sender_id", input.senderId)
      .eq("type", input.type);

    existingQuery = input.referenceId
      ? existingQuery.eq("reference_id", input.referenceId)
      : existingQuery.is("reference_id", null);

    const { data: existing, error: existingError } = await existingQuery.maybeSingle();

    if (existingError) {
      throw new Error(existingError.message || "Failed to check existing notification");
    }
    if (existing) return null;

    const { data, error } = await supabaseAdmin
      .from("notifications")
      .insert({
        recipient_id: input.recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title ?? null,
        message: input.message,
        reference_id: input.referenceId ?? null,
        is_read: false,
        read_at: null,
        expires_at: null,
      })
      .select(`
        id,
        recipient_id,
        sender_id,
        type,
        title,
        message,
        reference_id,
        is_read,
        created_at,
        read_at,
        expires_at,
        sender:profiles!notifications_sender_id_fkey (
          id,
          username,
          profile_image,
          country
        )
      `)
      .single();

    if (error) throw new Error(error.message || "Failed to create notification");
    return mapNotification(data as unknown as Record<string, unknown>);
  }

  export async function createSayHiNotification(
    senderId: string,
    recipientId: string,
    conversationId: string,
  ): Promise<NotificationRecord | null> {
    const { data: sender, error } = await supabaseAdmin
      .from("profiles")
      .select("username")
      .eq("id", senderId)
      .single();

    if (error) throw new Error(error.message || "Failed to load notification sender");

    const notification = await createNotification({
      recipientId,
      senderId,
      type: "say_hi",
      title: "Say Hi",
      message: `${sender.username} sent you a Say Hi.`,
      referenceId: conversationId,
    });

    if (notification) {
      emitToUser(recipientId, "notification:new", notification);
    }
    return notification;
  }

  export async function createRoomCreatedNotifications(
    creatorId: string,
    roomId: string,
    roomTitle: string,
  ): Promise<NotificationRecord[]> {
    const { data: friendships, error: friendshipError } = await supabaseAdmin
      .from("friendships")
      .select("user_one_id, user_two_id")
      .or(`user_one_id.eq.${creatorId},user_two_id.eq.${creatorId}`);

    if (friendshipError) {
      throw new Error(friendshipError.message || "Failed to load friends");
    }

    const recipientIds = Array.from(
      new Set(
        (friendships ?? []).map((friendship) =>
          friendship.user_one_id === creatorId
            ? friendship.user_two_id
            : friendship.user_one_id,
        ),
      ),
    ).filter((recipientId) => recipientId !== creatorId);

    const { data: creator, error: creatorError } = await supabaseAdmin
      .from("profiles")
      .select("username")
      .eq("id", creatorId)
      .single();

    if (creatorError) {
      throw new Error(creatorError.message || "Failed to load room creator");
    }

    const notifications: NotificationRecord[] = [];
    for (const recipientId of recipientIds) {
      try {
        const notification = await createNotification({
          recipientId,
          senderId: creatorId,
          type: "room_created",
          title: "New room",
          message: `${creator.username} created "${roomTitle}".`,
          referenceId: roomId,
        });
        if (notification) {
          notifications.push(notification);
          emitToUser(recipientId, "notification:new", notification);
        }
      } catch (error) {
        console.error(
          `[notification] Failed to create room notification for ${recipientId}:`,
          error,
        );
      }
    }
    return notifications;
  }

function mapNotification(row: Record<string, unknown>): NotificationRecord {
  const senderValue = row.sender;
  const sender = Array.isArray(senderValue) ? senderValue[0] : senderValue;

  return {
    id: String(row.id),
    recipient_id: String(row.recipient_id),
    sender_id: String(row.sender_id),
    type: row.type as NotificationType,
    title: typeof row.title === "string" ? row.title : null,
    message: String(row.message),
    reference_id: typeof row.reference_id === "string" ? row.reference_id : null,
    is_read: Boolean(row.is_read),
    created_at: String(row.created_at),
    read_at: typeof row.read_at === "string" ? row.read_at : null,
    expires_at: typeof row.expires_at === "string" ? row.expires_at : null,
    sender: sender && typeof sender === "object"
      ? {
          id: String((sender as Record<string, unknown>).id),
          username: String((sender as Record<string, unknown>).username),
          profile_image: typeof (sender as Record<string, unknown>).profile_image === "string"
            ? String((sender as Record<string, unknown>).profile_image)
            : null,
          country: typeof (sender as Record<string, unknown>).country === "string"
            ? String((sender as Record<string, unknown>).country)
            : null,
        }
      : null,
  };
}

function isExpired(notification: NotificationRecord, now: number): boolean {
  if (!notification.is_read || !notification.expires_at) return false;
  const expiresAt = new Date(notification.expires_at).getTime();
  return Number.isFinite(expiresAt) && expiresAt <= now;
}

async function getNotificationById(notificationId: string): Promise<NotificationRecord | null> {
  const { data, error } = await supabaseAdmin
    .from("notifications")
    .select(`
      id,
      recipient_id,
      sender_id,
      type,
      title,
      message,
      reference_id,
      is_read,
      created_at,
      read_at,
      expires_at,
      sender:profiles!notifications_sender_id_fkey (
        id,
        username,
        profile_image,
        country
      )
    `)
    .eq("id", notificationId)
    .maybeSingle();

  if (error) throw new Error(error.message || "Failed to load notification");
  return data ? mapNotification(data as unknown as Record<string, unknown>) : null;
}

export async function getNotifications(userId: string): Promise<NotificationRecord[]> {
  const { data, error } = await supabaseAdmin
    .from("notifications")
    .select(`
      id,
      recipient_id,
      sender_id,
      type,
      title,
      message,
      reference_id,
      is_read,
      created_at,
      read_at,
      expires_at,
      sender:profiles!notifications_sender_id_fkey (
        id,
        username,
        profile_image,
        country
      )
    `)
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message || "Failed to load notifications");

  const now = Date.now();
  return (data ?? [])
    .map((row) => mapNotification(row as unknown as Record<string, unknown>))
    .filter((notification) => !isExpired(notification, now));
}

export async function getUnreadNotificationCount(userId: string): Promise<{ count: number }> {
  const [notificationResult, friendRequestResult] = await Promise.all([
    supabaseAdmin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", userId)
      .eq("is_read", false),
    supabaseAdmin
      .from("friend_requests")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", userId),
  ]);

  if (notificationResult.error) {
    throw new Error(notificationResult.error.message || "Failed to count unread notifications");
  }
  if (friendRequestResult.error) {
    throw new Error(friendRequestResult.error.message || "Failed to count unread friend requests");
  }

  return {
    count: (notificationResult.count ?? 0) + (friendRequestResult.count ?? 0),
  };
}

export async function markNotificationAsRead(
  userId: string,
  notificationId: string,
): Promise<NotificationRecord> {
  const notification = await getNotificationById(notificationId);
  if (!notification) {
    throw new NotificationServiceError("Notification not found", 404);
  }
  if (notification.recipient_id !== userId) {
    throw new NotificationServiceError("You cannot modify another user's notification", 403);
  }

  if (notification.is_read) {
    return notification;
  }

  const readAt = new Date();
  const expiresAt = new Date(readAt.getTime() + 30 * 60 * 1000);

  const { data, error } = await supabaseAdmin
    .from("notifications")
    .update({
      is_read: true,
      read_at: readAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    })
    .eq("id", notificationId)
    .eq("recipient_id", userId)
    .select(`
      id,
      recipient_id,
      sender_id,
      type,
      title,
      message,
      reference_id,
      is_read,
      created_at,
      read_at,
      expires_at,
      sender:profiles!notifications_sender_id_fkey (
        id,
        username,
        profile_image,
        country
      )
    `)
    .single();

  if (error) throw new Error(error.message || "Failed to mark notification as read");
  return mapNotification(data as unknown as Record<string, unknown>);
}

export async function markAllNotificationsAsRead(
  userId: string,
): Promise<{ status: "read_all"; updatedCount: number }> {
  const readAt = new Date();
  const expiresAt = new Date(readAt.getTime() + 30 * 60 * 1000);

  const { data, error } = await supabaseAdmin
    .from("notifications")
    .update({
      is_read: true,
      read_at: readAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    })
    .eq("recipient_id", userId)
    .eq("is_read", false)
    .select("id");

  if (error) throw new Error(error.message || "Failed to mark notifications as read");
  return { status: "read_all", updatedCount: data?.length ?? 0 };
}

export async function deleteNotification(
  userId: string,
  notificationId: string,
): Promise<{ status: "deleted" }> {
  const notification = await getNotificationById(notificationId);
  if (!notification) {
    throw new NotificationServiceError("Notification not found", 404);
  }
  if (notification.recipient_id !== userId) {
    throw new NotificationServiceError("You cannot delete another user's notification", 403);
  }

  const { error } = await supabaseAdmin
    .from("notifications")
    .delete()
    .eq("id", notificationId)
    .eq("recipient_id", userId);

  if (error) throw new Error(error.message || "Failed to delete notification");
  return { status: "deleted" };
}

