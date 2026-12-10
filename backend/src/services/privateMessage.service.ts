import { supabaseAdmin } from "../lib/supabase.js";

export interface ConversationUnreadCount {
  conversationId: string;
  unreadCount: number;
}

export interface PrivateMessageUnreadState {
  totalUnreadCount: number;
  conversationUnreadCount: number;
}

export async function getPrivateMessageUnreadCount(userId: string): Promise<number> {
  const { data, error } = await supabaseAdmin.rpc(
    "get_private_message_unread_count",
    { p_user_id: userId },
  );

  if (error) {
    throw new Error(error.message || "Failed to get unread private message count");
  }

  const row = Array.isArray(data) ? data[0] : null;
  if (!row || typeof row !== "object") {
    return 0;
  }

  const unreadCount = (row as { unread_count?: number | string }).unread_count;
  const parsed = typeof unreadCount === "number"
    ? unreadCount
    : Number(unreadCount ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function getPrivateConversationUnreadCounts(
  userId: string,
): Promise<ConversationUnreadCount[]> {
  const { data, error } = await supabaseAdmin.rpc(
    "get_private_conversation_unread_counts",
    { p_user_id: userId },
  );

  if (error) {
    throw new Error(error.message || "Failed to get per-conversation unread counts");
  }

  if (!Array.isArray(data)) {
    return [];
  }

  return data.flatMap((row) => {
    if (!row || typeof row !== "object") {
      return [];
    }

    const typedRow = row as {
      conversation_id?: string;
      unread_count?: number | string;
    };
    if (typeof typedRow.conversation_id !== "string") {
      return [];
    }

    const unreadCount = typeof typedRow.unread_count === "number"
      ? typedRow.unread_count
      : Number(typedRow.unread_count ?? 0);

    if (!Number.isFinite(unreadCount) || unreadCount < 1) {
      return [];
    }

    return [{
      conversationId: typedRow.conversation_id,
      unreadCount,
    }];
  });
}

export async function getPrivateMessageUnreadState(
  userId: string,
  conversationId: string,
): Promise<PrivateMessageUnreadState> {
  const [totalUnreadCount, conversationCounts] = await Promise.all([
    getPrivateMessageUnreadCount(userId),
    getPrivateConversationUnreadCounts(userId),
  ]);

  const conversationUnreadCount =
    conversationCounts.find((item) => item.conversationId === conversationId)
      ?.unreadCount ?? 0;

  return {
    totalUnreadCount,
    conversationUnreadCount,
  };
}
