import { apiRequest } from "./api";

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

interface DataResponse<T> {
  data: T;
}

let unreadCount = 0;
let unreadFetchVersion = 0;
const unreadListeners = new Set<(count: number) => void>();

function emitUnreadCount(count: number): void {
  unreadCount = Math.max(0, count);
  unreadListeners.forEach((listener) => listener(unreadCount));
}

export function getUnreadNotificationCountValue(): number {
  return unreadCount;
}

export function subscribeToUnreadNotificationCount(
  listener: (count: number) => void,
): () => void {
  unreadListeners.add(listener);
  listener(unreadCount);
  return () => {
    unreadListeners.delete(listener);
  };
}

export function clearUnreadNotificationCount(): void {
  unreadFetchVersion += 1;
  emitUnreadCount(0);
}

export async function fetchNotifications(): Promise<NotificationRecord[]> {
  const response = await apiRequest<DataResponse<NotificationRecord[]>>(
    "/notifications",
  );
  return response.data;
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const fetchVersion = ++unreadFetchVersion;
  const response = await apiRequest<DataResponse<{ count: number }>>(
    "/notifications/unread-count",
  );
  if (fetchVersion === unreadFetchVersion) {
    emitUnreadCount(response.data.count);
  }
  return unreadCount;
}

export async function markNotificationAsRead(
  notificationId: string,
): Promise<NotificationRecord> {
  const response = await apiRequest<DataResponse<NotificationRecord>>(
    `/notifications/${notificationId}/read`,
    { method: "PATCH" },
  );
  return response.data;
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await apiRequest<DataResponse<{ status: "read_all"; updatedCount: number }>>(
    "/notifications/read-all",
    { method: "PATCH" },
  );
}

export async function deleteNotification(
  notificationId: string,
): Promise<void> {
  await apiRequest<DataResponse<{ status: "deleted" }>>(
    `/notifications/${notificationId}`,
    { method: "DELETE" },
  );
}
