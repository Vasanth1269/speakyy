import { supabaseAdmin } from "../lib/supabase.js";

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

export class FriendServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "FriendServiceError";
  }
}

function mapProfile(profile: Record<string, unknown>): FriendProfile {
  return {
    id: String(profile.id),
    username: String(profile.username),
    profile_image: typeof profile.profile_image === "string" ? profile.profile_image : null,
    country: typeof profile.country === "string" ? profile.country : null,
    native_language: typeof profile.native_language === "string" ? profile.native_language : null,
    learning_language: typeof profile.learning_language === "string" ? profile.learning_language : null,
  };
}

async function getPendingRequest(senderId: string, recipientId: string) {
  const { data, error } = await supabaseAdmin
    .from("friend_requests")
    .select("id, sender_id, recipient_id, created_at")
    .eq("sender_id", senderId)
    .eq("recipient_id", recipientId)
    .maybeSingle();

  if (error) throw new Error(error.message || "Failed to load friend request");
  return data;
}

export async function sendFriendRequest(
  senderId: string,
  recipientId: string,
): Promise<{ status: "request_sent" | "request_received" | "friends"; requestId?: string; created: boolean }> {
  if (senderId === recipientId) {
    throw new FriendServiceError("You cannot send a friend request to yourself", 400);
  }

  const { data: recipient, error: recipientError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", recipientId)
    .maybeSingle();

  if (recipientError) throw new Error(recipientError.message || "Failed to load recipient");
  if (!recipient) throw new FriendServiceError("Recipient not found", 404);

  const userOneId = senderId < recipientId ? senderId : recipientId;
  const userTwoId = senderId < recipientId ? recipientId : senderId;

  const { data: friendship, error: friendshipError } = await supabaseAdmin
    .from("friendships")
    .select("user_one_id, user_two_id")
    .eq("user_one_id", userOneId)
    .eq("user_two_id", userTwoId)
    .maybeSingle();

  if (friendshipError) throw new Error(friendshipError.message || "Failed to load friendship");
  if (friendship) return { status: "friends", created: false };

  const sentRequest = await getPendingRequest(senderId, recipientId);
  if (sentRequest) return { status: "request_sent", requestId: sentRequest.id, created: false };

  const receivedRequest = await getPendingRequest(recipientId, senderId);
  if (receivedRequest) return { status: "request_received", requestId: receivedRequest.id, created: false };

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("friend_requests")
    .insert({ sender_id: senderId, recipient_id: recipientId })
    .select("id")
    .single();

  if (insertError) throw new Error(insertError.message || "Failed to send friend request");
  return { status: "request_sent", requestId: inserted.id, created: true };
}

export async function getReceivedFriendRequests(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("friend_requests")
    .select(`
      id,
      sender_id,
      created_at,
      sender:profiles!friend_requests_sender_id_fkey (
        id,
        username,
        profile_image,
        country,
        native_language,
        learning_language
      )
    `)
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message || "Failed to load received friend requests");

  return (data ?? []).map((request) => {
    const sender = Array.isArray(request.sender) ? request.sender[0] : request.sender;
    return {
      id: request.id,
      sender_id: request.sender_id,
      created_at: request.created_at,
      sender: sender && typeof sender === "object"
        ? mapProfile(sender as Record<string, unknown>)
        : null,
    };
  });
}

async function getRequestForUser(requestId: string) {
  const { data, error } = await supabaseAdmin
    .from("friend_requests")
    .select("id, sender_id, recipient_id")
    .eq("id", requestId)
    .maybeSingle();

  if (error) throw new Error(error.message || "Failed to load friend request");
  if (!data) throw new FriendServiceError("Friend request not found", 404);
  return data;
}

export async function acceptFriendRequest(userId: string, requestId: string) {
  const { data, error } = await supabaseAdmin.rpc("accept_friend_request", {
    p_request_id: requestId,
    p_recipient_id: userId,
  });

  if (error) throw new Error(error.message || "Failed to accept friend request");

  const result = Array.isArray(data) ? data[0] : data as Record<string, unknown> | null;
  if (!result) throw new FriendServiceError("Friend request not found", 404);

  if (result.status === "not_found") {
    throw new FriendServiceError("Friend request not found", 404);
  }
  if (result.status === "forbidden") {
    throw new FriendServiceError("Only the recipient can accept this friend request", 403);
  }

  return {
    status: "friends",
    user_one_id: result.friendship_user_one_id,
    user_two_id: result.friendship_user_two_id,
  };
}

export async function rejectFriendRequest(userId: string, requestId: string) {
  const request = await getRequestForUser(requestId);
  if (request.recipient_id !== userId) {
    throw new FriendServiceError("Only the recipient can reject this friend request", 403);
  }

  const { error } = await supabaseAdmin
    .from("friend_requests")
    .delete()
    .eq("id", requestId)
    .eq("recipient_id", userId);

  if (error) throw new Error(error.message || "Failed to reject friend request");
  return { status: "rejected" };
}

export async function getFriends(userId: string): Promise<{ friends: FriendProfile[] }> {
  const { data, error } = await supabaseAdmin
    .from("friendships")
    .select("user_one_id, user_two_id")
    .or(`user_one_id.eq.${userId},user_two_id.eq.${userId}`);

  if (error) throw new Error(error.message || "Failed to load friends");

  const friendIds = (data ?? []).map((friendship) =>
    friendship.user_one_id === userId ? friendship.user_two_id : friendship.user_one_id,
  );

  if (friendIds.length === 0) return { friends: [] };

  const { data: profiles, error: profilesError } = await supabaseAdmin
    .from("profiles")
    .select("id, username, profile_image, country, native_language, learning_language")
    .in("id", friendIds);

  if (profilesError) throw new Error(profilesError.message || "Failed to load friend profiles");

  return {
    friends: (profiles ?? []).map((profile) => mapProfile(profile as Record<string, unknown>)),
  };
}

export async function removeFriend(userId: string, friendId: string) {
  if (userId === friendId) {
    throw new FriendServiceError("You cannot remove yourself as a friend", 400);
  }

  const userOneId = userId < friendId ? userId : friendId;
  const userTwoId = userId < friendId ? friendId : userId;

  const { data, error } = await supabaseAdmin
    .from("friendships")
    .delete()
    .eq("user_one_id", userOneId)
    .eq("user_two_id", userTwoId)
    .select("user_one_id, user_two_id")
    .maybeSingle();

  if (error) throw new Error(error.message || "Failed to remove friend");
  if (!data) throw new FriendServiceError("Friendship not found", 404);
  return { status: "removed" };
}

export async function getRelationshipStatus(
  userId: string,
  otherUserId: string,
): Promise<{ status: RelationshipStatus }> {
  if (userId === otherUserId) {
    throw new FriendServiceError("You cannot check your own relationship status", 400);
  }

  const userOneId = userId < otherUserId ? userId : otherUserId;
  const userTwoId = userId < otherUserId ? otherUserId : userId;

  const { data: friendship, error: friendshipError } = await supabaseAdmin
    .from("friendships")
    .select("user_one_id")
    .eq("user_one_id", userOneId)
    .eq("user_two_id", userTwoId)
    .maybeSingle();

  if (friendshipError) throw new Error(friendshipError.message || "Failed to load friendship");
  if (friendship) return { status: "friends" };

  const sentRequest = await getPendingRequest(userId, otherUserId);
  if (sentRequest) return { status: "request_sent" };

  const receivedRequest = await getPendingRequest(otherUserId, userId);
  if (receivedRequest) return { status: "request_received" };

  return { status: "none" };
}
