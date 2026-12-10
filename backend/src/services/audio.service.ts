import { supabaseAdmin } from "../lib/supabase.js";
import { createLiveKitToken } from "../lib/livekit.js";
import {
  NotRoomMemberError,
  RoomNotActiveError,
  RoomNotFoundError,
} from "./room.service.js";

export interface AudioTokenResult {
  token: string;
  url: string;
}

export async function generateRoomAudioToken(
  roomId: string,
  userId: string,
): Promise<AudioTokenResult> {
  // 1. Verify the room exists
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError("Room not found");
  }

  // 2. Verify the room is active
  if (room.status !== "active") {
    throw new RoomNotActiveError("Room is not active");
  }

  // 3. Verify the authenticated user is a member of room_members & read role
  const { data: member, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .single();

  if (memberError || !member) {
    throw new NotRoomMemberError("User is not a member of this room");
  }

  // 4. Fetch profile to provide user's name on LiveKit participant
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("username")
    .eq("id", userId)
    .single();

  const role = member.role as "owner" | "speaker" | "listener";

  // 5. Generate LiveKit token
  const result = await createLiveKitToken(
    roomId,
    userId,
    role,
    profile?.username,
  );

  return result;
}
