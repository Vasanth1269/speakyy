import { apiRequest } from "./api";

export interface ParticipantProfile {
  id: string;
  username: string;
  profileImage: string | null;
  country: string | null;
  nativeLanguage: string | null;
  learningLanguage: string | null;
}

export interface ConversationLastMessage {
  id: string;
  senderId: string;
  content: string | null;
  createdAt: string;
  hasAttachment: boolean;
}

export interface ConversationSummary {
  id: string;
  otherParticipant: ParticipantProfile | null;
  lastMessage: ConversationLastMessage | null;
  updatedAt: string;
}

export interface MessageAttachment {
  id: string;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  url?: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  senderId: string;
  sender: {
    username: string;
    profileImage: string | null;
  };
  content: string | null;
  attachment: MessageAttachment | null;
  createdAt: string;
  isSeen: boolean;
}

export interface GetConversationMessagesResponse {
  messages: ConversationMessage[];
  nextCursor: string | null;
  otherParticipantLastReadMessageId: string | null;
}

export async function fetchUserConversations(): Promise<{ conversations: ConversationSummary[] }> {
  return apiRequest<{ conversations: ConversationSummary[] }>("/conversations");
}

export async function fetchConversationMessages(
  conversationId: string,
  cursor?: string,
): Promise<GetConversationMessagesResponse> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return apiRequest<GetConversationMessagesResponse>(`/conversations/${conversationId}/messages${query}`);
}

export async function sendPrivateMessageApi(
  conversationId: string,
  content?: string,
  file?: File,
): Promise<{ message: ConversationMessage }> {
  let body: BodyInit;
  if (file) {
    const formData = new FormData();
    if (content) formData.append("content", content);
    formData.append("image", file);
    body = formData;
  } else {
    body = JSON.stringify({ content });
  }

  return apiRequest<{ message: ConversationMessage }>(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body,
  });
}

export async function markConversationReadApi(
  conversationId: string,
  messageId?: string,
): Promise<{ conversationId: string; readerId: string; lastReadMessageId: string | null; updated: boolean }> {
  return apiRequest<{
    conversationId: string;
    readerId: string;
    lastReadMessageId: string | null;
    updated: boolean;
  }>(`/conversations/${conversationId}/read`, {
    method: "POST",
    body: JSON.stringify({ messageId }),
  });
}
