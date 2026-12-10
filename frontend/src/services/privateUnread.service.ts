import { apiRequest } from "./api";

export interface PrivateMessageUnreadUpdate {
  conversationId: string;
  totalUnreadCount: number;
  conversationUnreadCount: number;
}

interface ConversationUnreadItem {
  conversationId: string;
  unreadCount: number;
}

let totalUnreadCount = 0;
let conversationUnreadCounts = new Map<string, number>();
const totalListeners = new Set<(count: number) => void>();
const conversationListeners = new Set<(counts: Map<string, number>) => void>();

function emitTotal(count: number): void {
  totalUnreadCount = Math.max(0, count);
  totalListeners.forEach((listener) => listener(totalUnreadCount));
}

function emitConversationCounts(
  counts: Map<string, number>,
): void {
  conversationUnreadCounts = new Map(counts);
  conversationListeners.forEach((listener) =>
    listener(new Map(conversationUnreadCounts)),
  );
}

export function getPrivateMessageUnreadCountValue(): number {
  return totalUnreadCount;
}

export function getConversationUnreadCountValue(
  conversationId: string,
): number {
  return conversationUnreadCounts.get(conversationId) ?? 0;
}

export function subscribeToPrivateMessageUnreadCount(
  listener: (count: number) => void,
): () => void {
  totalListeners.add(listener);
  listener(totalUnreadCount);
  return () => totalListeners.delete(listener);
}

export function subscribeToConversationUnreadCounts(
  listener: (counts: Map<string, number>) => void,
): () => void {
  conversationListeners.add(listener);
  listener(new Map(conversationUnreadCounts));
  return () => conversationListeners.delete(listener);
}

export async function fetchPrivateMessageUnreadCounts(): Promise<void> {
  const [totalResponse, conversationsResponse] = await Promise.all([
    apiRequest<{ data: { unreadCount: number } }>("/messages/unread-count"),
    apiRequest<{ data: { conversations: ConversationUnreadItem[] } }>("/messages/unread-counts"),
  ]);

  emitTotal(totalResponse.data.unreadCount);

  const counts = new Map<string, number>();
  for (const item of conversationsResponse.data.conversations) {
    if (item.unreadCount > 0) {
      counts.set(item.conversationId, item.unreadCount);
    }
  }
  emitConversationCounts(counts);
}

export function applyPrivateMessageUnreadUpdate(
  update: PrivateMessageUnreadUpdate,
): void {
  emitTotal(update.totalUnreadCount);

  const counts = new Map(conversationUnreadCounts);
  if (update.conversationUnreadCount > 0) {
    counts.set(update.conversationId, update.conversationUnreadCount);
  } else {
    counts.delete(update.conversationId);
  }
  emitConversationCounts(counts);
}

export function clearPrivateMessageUnreadCounts(): void {
  emitTotal(0);
  emitConversationCounts(new Map());
}
