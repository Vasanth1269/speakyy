import { supabaseAdmin } from "../lib/supabase.js";
import type { CreateRoomInput } from "../validators/room.validators.js";

export interface RoomRecord {
  id: string;
  owner_id: string;
  title: string;
  language: string;
  description: string | null;
  status: "active" | "ended";
  created_at: string;
}

export class RoomNotFoundError extends Error {
  constructor(message = "Room not found") {
    super(message);
    this.name = "RoomNotFoundError";
  }
}

export class RoomNotActiveError extends Error {
  constructor(message = "Room is not active") {
    super(message);
    this.name = "RoomNotActiveError";
  }
}

export class NotRoomMemberError extends Error {
  constructor(message = "User is not a member of this room") {
    super(message);
    this.name = "NotRoomMemberError";
  }
}

export class NotRoomOwnerError extends Error {
  constructor(message = "Only the room owner can perform this operation") {
    super(message);
    this.name = "NotRoomOwnerError";
  }
}

export class InvalidTargetRoleError extends Error {
  constructor(message = "Invalid target member role") {
    super(message);
    this.name = "InvalidTargetRoleError";
  }
}

export class OwnerCannotTargetSelfError extends Error {
  constructor(message = "Owner cannot perform this action on themselves") {
    super(message);
    this.name = "OwnerCannotTargetSelfError";
  }
}

export interface RoomMemberProfile {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
  role: "owner" | "speaker" | "listener";
}

export interface CreateRoomResult {
  room: RoomRecord;
  owner: RoomMemberProfile;
}

export async function createRoom(
  userId: string,
  input: CreateRoomInput,
): Promise<CreateRoomResult> {
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .insert({
      owner_id: userId,
      title: input.title,
      language: input.language,
      description: input.description ?? null,
      status: "active",
    })
    .select("*")
    .single();

  if (roomError || !room) {
    throw new Error(roomError?.message || "Failed to create room");
  }

  const { error: memberError } = await supabaseAdmin
    .from("room_members")
    .insert({
      room_id: room.id,
      user_id: userId,
      is_owner: true,
      role: "owner",
      stage_request_status: "none",
      stage_request_direction: null,
      stage_request_cooldown_until: null,
    });

  if (memberError) {
    // Roll back room creation if owner membership fails
    await supabaseAdmin.from("rooms").delete().eq("id", room.id);
    throw new Error(memberError.message || "Failed to create owner membership");
  }

  const { data: ownerProfile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id, username, profile_image, country")
    .eq("id", userId)
    .single();

  if (profileError || !ownerProfile) {
    await supabaseAdmin.from("room_members").delete().eq("room_id", room.id).eq("user_id", userId);
    await supabaseAdmin.from("rooms").delete().eq("id", room.id);
    throw new Error(profileError?.message || "Failed to fetch owner profile");
  }

  return {
    room: room as RoomRecord,
    owner: {
      id: userId,
      username: ownerProfile.username,
      profile_image: ownerProfile.profile_image ?? null,
      country: ownerProfile.country ?? null,
      role: "owner",
    },
  };
}

export interface RoomUserProfile {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
}

export interface ActiveRoomResponseItem {
  id: string;
  title: string;
  language: string;
  owner: RoomUserProfile;
  members: RoomUserProfile[];
  member_count: number;
  status: "active";
}

export async function getActiveRooms(): Promise<ActiveRoomResponseItem[]> {
  const { data: rooms, error: roomsError } = await supabaseAdmin
    .from("rooms")
    .select("id, owner_id, title, language, status, created_at")
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (roomsError) {
    throw new Error(roomsError.message || "Failed to fetch active rooms");
  }

  if (!rooms || rooms.length === 0) {
    return [];
  }

  const roomIds = rooms.map((room) => room.id);

  const { data: members, error: membersError } = await supabaseAdmin
    .from("room_members")
    .select("room_id, user_id, joined_at")
    .in("room_id", roomIds)
    .order("joined_at", { ascending: true });

  if (membersError) {
    throw new Error(membersError.message || "Failed to fetch room members");
  }

  const allUserIds = Array.from(
    new Set([
      ...rooms.map((room) => room.owner_id),
      ...(members ?? []).map((member) => member.user_id),
    ]),
  );

  const { data: profiles, error: profilesError } = await supabaseAdmin
    .from("profiles")
    .select("id, username, profile_image, country")
    .in("id", allUserIds);

  if (profilesError) {
    throw new Error(profilesError.message || "Failed to fetch profiles");
  }

  const profileMap = new Map<string, RoomUserProfile>();
  for (const profile of profiles ?? []) {
    profileMap.set(profile.id, {
      id: profile.id,
      username: profile.username,
      profile_image: profile.profile_image ?? null,
      country: profile.country ?? null,
    });
  }

  const membersByRoom = new Map<string, RoomUserProfile[]>();
  for (const member of members ?? []) {
    const profile = profileMap.get(member.user_id) ?? {
      id: member.user_id,
      username: "Unknown",
      profile_image: null,
      country: null,
    };

    const existingList = membersByRoom.get(member.room_id) ?? [];
    existingList.push(profile);
    membersByRoom.set(member.room_id, existingList);
  }

  return rooms.map((room) => {
    const ownerProfile = profileMap.get(room.owner_id) ?? {
      id: room.owner_id,
      username: "Unknown",
      profile_image: null,
      country: null,
    };

    const roomMembers = membersByRoom.get(room.id) ?? [];

    return {
      id: room.id,
      title: room.title,
      language: room.language,
      owner: ownerProfile,
      members: roomMembers,
      member_count: roomMembers.length,
      status: "active" as const,
    };
  });
}

export async function getActiveRoomById(
  roomId: string,
): Promise<ActiveRoomResponseItem | null> {
  const rooms = await getActiveRooms();
  return rooms.find((room) => room.id === roomId) ?? null;
}

export interface JoinedRoomInfo {
  id: string;
  title: string;
  language: string;
  status: "active";
}

export interface JoinRoomResult {
  room: JoinedRoomInfo;
  member: RoomMemberProfile;
}

export interface LeaveRoomResult {
  success: boolean;
  message: string;
  roomClosed?: boolean;
}

export async function joinRoom(
  roomId: string,
  userId: string,
): Promise<JoinRoomResult> {
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, title, language, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError();
  }

  if (room.status !== "active") {
    throw new RoomNotActiveError("Room is not active");
  }

  // Check if already an active member
  const { data: existingMember, error: memberCheckError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberCheckError) {
    throw new Error(memberCheckError.message || "Failed to check room membership");
  }

  let role: "owner" | "speaker" | "listener" = "listener";

  if (!existingMember) {
    const { error: insertError } = await supabaseAdmin
      .from("room_members")
      .insert({
        room_id: roomId,
        user_id: userId,
        is_owner: false,
        role: "listener",
        stage_request_status: "none",
        stage_request_direction: null,
        stage_request_cooldown_until: null,
      });

    if (insertError) {
      throw new Error(insertError.message || "Failed to join room");
    }
  } else {
    role = existingMember.role as "owner" | "speaker" | "listener";
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id, username, profile_image, country")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error(profileError?.message || "Failed to fetch user profile");
  }

  return {
    room: {
      id: room.id,
      title: room.title,
      language: room.language,
      status: "active",
    },
    member: {
      id: userId,
      username: profile.username,
      profile_image: profile.profile_image ?? null,
      country: profile.country ?? null,
      role,
    },
  };
}

export async function leaveRoom(
  roomId: string,
  userId: string,
): Promise<LeaveRoomResult> {
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, owner_id, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError();
  }

  const { data: member, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("is_owner, role")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to verify room membership");
  }

  if (!member) {
    throw new NotRoomMemberError();
  }

  const isOwner = member.is_owner || room.owner_id === userId;

  if (isOwner) {
    const { error: updateError } = await supabaseAdmin
      .from("rooms")
      .update({ status: "ended" })
      .eq("id", roomId);

    if (updateError) {
      throw new Error(updateError.message || "Failed to end room");
    }

    // Delete all chat messages for this room when it is ended by the owner.
    // This cleanup is part of the room lifecycle — messages are temporary and
    // only exist while the room is active.
    const { error: messagesDeleteError } = await supabaseAdmin
      .from("room_messages")
      .delete()
      .eq("room_id", roomId);

    if (messagesDeleteError) {
      throw new Error(messagesDeleteError.message || "Failed to delete room messages");
    }

    const { error: deleteMemberError } = await supabaseAdmin
      .from("room_members")
      .delete()
      .eq("room_id", roomId)
      .eq("user_id", userId);

    if (deleteMemberError) {
      throw new Error(deleteMemberError.message || "Failed to remove owner membership");
    }

    return {
      success: true,
      message: "Room ended by owner",
      roomClosed: true,
    };
  }

  // Normal member (speaker / listener)
  const { error: deleteError } = await supabaseAdmin
    .from("room_members")
    .delete()
    .eq("room_id", roomId)
    .eq("user_id", userId);

  if (deleteError) {
    throw new Error(deleteError.message || "Failed to leave room");
  }

  return {
    success: true,
    message: "Left room successfully",
  };
}

export async function removeSpeakerFromStage(
  roomId: string,
  authenticatedUserId: string,
  targetUserId: string,
): Promise<{ room_id: string; user_id: string }> {
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, owner_id, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError();
  }

  if (room.status !== "active") {
    throw new RoomNotActiveError("Room is not active");
  }

  if (room.owner_id !== authenticatedUserId) {
    throw new NotRoomOwnerError();
  }

  if (targetUserId === room.owner_id || targetUserId === authenticatedUserId) {
    throw new OwnerCannotTargetSelfError();
  }

  const { data: targetMember, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to check member status");
  }

  if (!targetMember) {
    throw new NotRoomMemberError("Target user is not a member of this room");
  }

  if (targetMember.role !== "speaker") {
    throw new InvalidTargetRoleError("Target member must be a speaker");
  }

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      role: "listener",
      stage_request_status: "none",
      stage_request_direction: null,
      stage_request_cooldown_until: null,
    })
    .eq("room_id", roomId)
    .eq("user_id", targetUserId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to remove speaker from stage");
  }

  return {
    room_id: roomId,
    user_id: targetUserId,
  };
}

export async function removeListenerFromRoom(
  roomId: string,
  authenticatedUserId: string,
  targetUserId: string,
): Promise<{ room_id: string; user_id: string }> {
  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .select("id, owner_id, status")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    throw new RoomNotFoundError();
  }

  if (room.status !== "active") {
    throw new RoomNotActiveError("Room is not active");
  }

  if (room.owner_id !== authenticatedUserId) {
    throw new NotRoomOwnerError();
  }

  if (targetUserId === room.owner_id || targetUserId === authenticatedUserId) {
    throw new OwnerCannotTargetSelfError();
  }

  const { data: targetMember, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to check member status");
  }

  if (!targetMember) {
    throw new NotRoomMemberError("Target user is not a member of this room");
  }

  if (targetMember.role !== "listener") {
    throw new InvalidTargetRoleError("Target member must be a listener");
  }

  const { error: deleteError } = await supabaseAdmin
    .from("room_members")
    .delete()
    .eq("room_id", roomId)
    .eq("user_id", targetUserId);

  if (deleteError) {
    throw new Error(deleteError.message || "Failed to remove member from room");
  }

  return {
    room_id: roomId,
    user_id: targetUserId,
  };
}

