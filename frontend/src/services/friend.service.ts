import { apiRequest } from "./api";

export type RelationshipStatus =
  | "none"
  | "request_sent"
  | "request_received"
  | "friends";

export interface FriendProfile {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
  native_language: string | null;
  learning_language: string | null;
}

export interface ReceivedFriendRequest {
  id: string;
  sender_id: string;
  created_at: string;
  sender: FriendProfile | null;
}

interface DataResponse<T> {
  data: T;
}

export async function getRelationshipStatus(
  userId: string,
): Promise<RelationshipStatus> {
  const response = await apiRequest<DataResponse<{ status: RelationshipStatus }>>(
    `/friends/status/${userId}`,
  );
  return response.data.status;
}

export async function getFriends(): Promise<FriendProfile[]> {
  const response = await apiRequest<DataResponse<{ friends: FriendProfile[] }>>(
    "/friends",
  );
  return response.data.friends;
}

export async function removeFriend(
  friendId: string,
): Promise<{ status: "removed" }> {
  const response = await apiRequest<
    DataResponse<{ status: "removed"; user_one_id: string; user_two_id: string }>
  >(`/friends/${friendId}`, {
    method: "DELETE",
  });
  return response.data;
}

export async function sendFriendRequest(
  recipientId: string,
): Promise<{ status: RelationshipStatus; requestId?: string; created: boolean }> {
  const response = await apiRequest<
    DataResponse<{
      status: RelationshipStatus;
      requestId?: string;
      created: boolean;
    }>
  >("/friend-requests", {
    method: "POST",
    body: JSON.stringify({ recipientId }),
  });
  return response.data;
}

export async function getReceivedFriendRequests(): Promise<ReceivedFriendRequest[]> {
  const response = await apiRequest<DataResponse<ReceivedFriendRequest[]>>(
    "/friend-requests/received",
  );
  return response.data;
}

export async function acceptFriendRequest(
  requestId: string,
): Promise<{ status: "friends" }> {
  const response = await apiRequest<
    DataResponse<{ status: "friends"; user_one_id: string; user_two_id: string }>
  >(`/friend-requests/${requestId}/accept`, {
    method: "POST",
  });
  return response.data;
}

export async function rejectFriendRequest(
  requestId: string,
): Promise<{ status: "rejected" }> {
  const response = await apiRequest<DataResponse<{ status: "rejected" }>>(
    `/friend-requests/${requestId}/reject`,
    { method: "POST" },
  );
  return response.data;
}
