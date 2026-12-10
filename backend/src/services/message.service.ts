import { supabaseAdmin } from "../lib/supabase.js";
import { emitToRoom } from "../realtime/socket.js";
import {
  NotRoomMemberError,
  RoomNotActiveError,
  RoomNotFoundError,
} from "./room.service.js";

export interface RoomMessage {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  profileImage: string | null;
  content: string;
  createdAt: string;
}

export async function getRoomMessages(
  roomId: string,
  userId: string,
): Promise<RoomMessage[]> {
  // Verify room exists and is active
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError();
  }

  if (room.status !== "active") {
    throw new RoomNotActiveError();
  }

  // Verify the requesting user is a member of the room
  const { data: membership, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to verify room membership");
  }

  if (!membership) {
    throw new NotRoomMemberError();
  }

  // Fetch the latest 20 messages ordered newest first, then reverse for oldest->newest
  const { data: rows, error: messagesError } = await supabaseAdmin
    .from("room_messages")
    .select(
      `
      id,
      room_id,
      user_id,
      content,
      created_at,
      profiles!room_messages_user_id_fkey (
        username,
        profile_image
      )
    `,
    )
    .eq("room_id", roomId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (messagesError) {
    throw new Error(messagesError.message || "Failed to fetch room messages");
  }

  const messages: RoomMessage[] = (rows ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    return {
      id: row.id,
      roomId: row.room_id,
      userId: row.user_id,
      username: profile?.username ?? "Unknown",
      profileImage: profile?.profile_image ?? null,
      content: row.content,
      createdAt: row.created_at,
    };
  });

  // Reverse so the response is oldest -> newest
  messages.reverse();

  return messages;
}

export async function sendRoomMessage(
  roomId: string,
  userId: string,
  content: string,
): Promise<RoomMessage> {
  // Verify room exists and is active
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError();
  }

  if (room.status !== "active") {
    throw new RoomNotActiveError();
  }

  // Verify the sender is a room member
  const { data: membership, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to verify room membership");
  }

  if (!membership) {
    throw new NotRoomMemberError();
  }

  // Insert message
  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("room_messages")
    .insert({
      room_id: roomId,
      user_id: userId,
      content,
    })
    .select("id, room_id, user_id, content, created_at")
    .single();

  if (insertError || !inserted) {
    throw new Error(insertError?.message || "Failed to insert room message");
  }

  // Load sender profile for the response
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("username, profile_image")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error(profileError?.message || "Failed to fetch sender profile");
  }

  const message: RoomMessage = {
    id: inserted.id,
    roomId: inserted.room_id,
    userId: inserted.user_id,
    username: profile.username,
    profileImage: profile.profile_image ?? null,
    content: inserted.content,
    createdAt: inserted.created_at,
  };

  // Emit realtime event only after successful database insert
  emitToRoom(roomId, "room:message", {
    roomId,
    message,
  });

  return message;
}
