import { supabaseAdmin } from "../lib/supabase.js";
import { emitToRoom, emitToUser } from "../realtime/socket.js";
import {
  NotRoomMemberError,
  RoomNotActiveError,
  RoomNotFoundError,
} from "./room.service.js";

export class NotRoomOwnerError extends Error {
  constructor(message = "Only the room owner can perform this action") {
    super(message);
    this.name = "NotRoomOwnerError";
  }
}

export class ForbiddenStageActionError extends Error {
  constructor(message = "Forbidden stage action") {
    super(message);
    this.name = "ForbiddenStageActionError";
  }
}

export class InvalidStageStateError extends Error {
  constructor(message = "Invalid stage state for this action") {
    super(message);
    this.name = "InvalidStageStateError";
  }
}

export class StageCooldownActiveError extends Error {
  constructor(message = "Stage request cooldown is currently active") {
    super(message);
    this.name = "StageCooldownActiveError";
  }
}

export interface StageUserProfile {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
  role: "owner" | "speaker" | "listener";
}

async function getActiveRoom(roomId: string): Promise<{ id: string; owner_id: string; title: string; status: string }> {
  const { data: room, error } = await supabaseAdmin
    .from("rooms")
    .select("id, owner_id, title, status")
    .eq("id", roomId)
    .single();

  if (error || !room) {
    throw new RoomNotFoundError();
  }

  if (room.status !== "active") {
    throw new RoomNotActiveError("Room is not active");
  }

  return room;
}

async function getUserProfile(userId: string): Promise<{ id: string; username: string; profile_image: string | null; country: string | null }> {
  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("id, username, profile_image, country")
    .eq("id", userId)
    .single();

  if (error || !profile) {
    throw new Error(error?.message || "Failed to fetch user profile");
  }

  return {
    id: profile.id,
    username: profile.username,
    profile_image: profile.profile_image ?? null,
    country: profile.country ?? null,
  };
}

/**
 * 1. Listener -> Owner: Send Stage Request
 */
export async function requestStage(
  roomId: string,
  userId: string,
): Promise<{ success: boolean; message: string; user: StageUserProfile }> {
  const room = await getActiveRoom(roomId);

  const { data: member, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner, stage_request_status, stage_request_direction, stage_request_cooldown_until")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to verify room membership");
  }

  if (!member) {
    throw new NotRoomMemberError();
  }

  if (member.is_owner || room.owner_id === userId) {
    throw new ForbiddenStageActionError("Room owner is already on stage");
  }

  if (member.role !== "listener") {
    throw new InvalidStageStateError("Only listeners can request stage access");
  }

  if (member.stage_request_status === "pending") {
    throw new InvalidStageStateError("Stage request is already pending");
  }

  if (member.stage_request_cooldown_until) {
    const cooldownTime = new Date(member.stage_request_cooldown_until).getTime();
    if (Date.now() < cooldownTime) {
      throw new StageCooldownActiveError("Please wait before requesting stage access again");
    }
  }

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      stage_request_status: "pending",
      stage_request_direction: "listener_to_owner",
    })
    .eq("room_id", roomId)
    .eq("user_id", userId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to submit stage request");
  }

  const profile = await getUserProfile(userId);
  const userPayload: StageUserProfile = {
    ...profile,
    role: "listener",
  };

  // Emit stage:request ONLY to the room owner
  emitToUser(room.owner_id, "stage:request", {
    roomId: room.id,
    user: userPayload,
    id: userPayload.id,
    username: userPayload.username,
    profile_image: userPayload.profile_image,
    country: userPayload.country,
    role: userPayload.role,
  });

  return {
    success: true,
    message: "Stage request sent to owner",
    user: userPayload,
  };
}

/**
 * 2. Accept Stage Request — Owner
 */
export async function acceptStageRequest(
  roomId: string,
  requesterId: string,
  targetUserId: string,
): Promise<{ success: boolean; message: string; user: StageUserProfile }> {
  const room = await getActiveRoom(roomId);

  if (room.owner_id !== requesterId) {
    throw new NotRoomOwnerError();
  }

  const { data: targetMember, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner, stage_request_status, stage_request_direction")
    .eq("room_id", roomId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to check member status");
  }

  if (!targetMember) {
    throw new NotRoomMemberError("Target user is not a member of this room");
  }

  if (
    targetMember.stage_request_status !== "pending" ||
    targetMember.stage_request_direction !== "listener_to_owner"
  ) {
    throw new InvalidStageStateError("No pending stage request from this user");
  }

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      role: "speaker",
      stage_request_status: "approved",
      stage_request_direction: "listener_to_owner",
      stage_request_cooldown_until: null,
    })
    .eq("room_id", roomId)
    .eq("user_id", targetUserId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to accept stage request");
  }

  const profile = await getUserProfile(targetUserId);
  const updatedUser: StageUserProfile = {
    ...profile,
    role: "speaker",
  };

  // Emit stage:accepted to the entire room
  emitToRoom(roomId, "stage:accepted", {
    roomId,
    user: updatedUser,
  });

  return {
    success: true,
    message: "Stage request accepted",
    user: updatedUser,
  };
}

/**
 * 3. Reject Stage Request — Owner
 */
export async function rejectStageRequest(
  roomId: string,
  requesterId: string,
  targetUserId: string,
): Promise<{ success: boolean; message: string }> {
  const room = await getActiveRoom(roomId);

  if (room.owner_id !== requesterId) {
    throw new NotRoomOwnerError();
  }

  const { data: targetMember, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner, stage_request_status, stage_request_direction")
    .eq("room_id", roomId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to check member status");
  }

  if (!targetMember) {
    throw new NotRoomMemberError("Target user is not a member of this room");
  }

  if (
    targetMember.stage_request_status !== "pending" ||
    targetMember.stage_request_direction !== "listener_to_owner"
  ) {
    throw new InvalidStageStateError("No pending stage request from this user");
  }

  // Set 2 minute cooldown period
  const cooldownUntil = new Date(Date.now() + 2 * 60 * 1000).toISOString();

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      role: "listener",
      stage_request_status: "rejected",
      stage_request_direction: "listener_to_owner",
      stage_request_cooldown_until: cooldownUntil,
    })
    .eq("room_id", roomId)
    .eq("user_id", targetUserId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to reject stage request");
  }

  // Emit stage:rejected ONLY to the requesting listener
  emitToUser(targetUserId, "stage:rejected", {
    roomId,
    message: "Stage request was rejected by owner",
  });

  return {
    success: true,
    message: "Stage request rejected",
  };
}

/**
 * 4. Stage Invitation — Owner -> Specific Listener
 */
export async function inviteToStage(
  roomId: string,
  requesterId: string,
  targetUserId: string,
): Promise<{ success: boolean; message: string }> {
  const room = await getActiveRoom(roomId);

  if (room.owner_id !== requesterId) {
    throw new NotRoomOwnerError();
  }

  if (targetUserId === requesterId) {
    throw new ForbiddenStageActionError("Cannot invite yourself to stage");
  }

  const { data: targetMember, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner, stage_request_status")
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
    throw new InvalidStageStateError("Only listeners can be invited to stage");
  }

  if (targetMember.stage_request_status === "pending") {
    throw new InvalidStageStateError("User already has a pending stage request or invitation");
  }

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      stage_request_status: "pending",
      stage_request_direction: "owner_to_listener",
    })
    .eq("room_id", roomId)
    .eq("user_id", targetUserId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to send stage invitation");
  }

  const ownerProfile = await getUserProfile(requesterId);

  // Emit stage:invite ONLY to the selected listener (NOT to the room)
  emitToUser(targetUserId, "stage:invite", {
    roomId: room.id,
    roomTitle: room.title,
    owner: {
      id: ownerProfile.id,
      username: ownerProfile.username,
      profile_image: ownerProfile.profile_image,
    },
  });

  return {
    success: true,
    message: "Stage invitation sent to listener",
  };
}

/**
 * 5. Accept Invitation — Listener
 */
export async function acceptStageInvite(
  roomId: string,
  requesterId: string,
  targetUserId: string,
): Promise<{ success: boolean; message: string; user: StageUserProfile }> {
  const room = await getActiveRoom(roomId);

  if (requesterId !== targetUserId) {
    throw new ForbiddenStageActionError("Only the invited listener can accept this invitation");
  }

  const { data: member, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner, stage_request_status, stage_request_direction")
    .eq("room_id", roomId)
    .eq("user_id", requesterId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to verify room membership");
  }

  if (!member) {
    throw new NotRoomMemberError();
  }

  if (
    member.stage_request_status !== "pending" ||
    member.stage_request_direction !== "owner_to_listener"
  ) {
    throw new InvalidStageStateError("No pending stage invitation found");
  }

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      role: "speaker",
      stage_request_status: "approved",
      stage_request_direction: "owner_to_listener",
      stage_request_cooldown_until: null,
    })
    .eq("room_id", roomId)
    .eq("user_id", requesterId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to accept stage invitation");
  }

  const profile = await getUserProfile(requesterId);
  const updatedUser: StageUserProfile = {
    ...profile,
    role: "speaker",
  };

  // Emit stage:accepted to the entire room
  emitToRoom(roomId, "stage:accepted", {
    roomId,
    user: updatedUser,
  });

  return {
    success: true,
    message: "Stage invitation accepted",
    user: updatedUser,
  };
}

/**
 * 6. Reject Invitation — Listener
 */
export async function rejectStageInvite(
  roomId: string,
  requesterId: string,
  targetUserId: string,
): Promise<{ success: boolean; message: string }> {
  const room = await getActiveRoom(roomId);

  if (requesterId !== targetUserId) {
    throw new ForbiddenStageActionError("Only the invited listener can reject this invitation");
  }

  const { data: member, error: memberError } = await supabaseAdmin
    .from("room_members")
    .select("role, is_owner, stage_request_status, stage_request_direction")
    .eq("room_id", roomId)
    .eq("user_id", requesterId)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message || "Failed to verify room membership");
  }

  if (!member) {
    throw new NotRoomMemberError();
  }

  if (
    member.stage_request_status !== "pending" ||
    member.stage_request_direction !== "owner_to_listener"
  ) {
    throw new InvalidStageStateError("No pending stage invitation found");
  }

  const { error: updateError } = await supabaseAdmin
    .from("room_members")
    .update({
      role: "listener",
      stage_request_status: "rejected",
      stage_request_direction: "owner_to_listener",
      stage_request_cooldown_until: null,
    })
    .eq("room_id", roomId)
    .eq("user_id", requesterId);

  if (updateError) {
    throw new Error(updateError.message || "Failed to reject stage invitation");
  }

  // Emit stage:rejected ONLY to the owner
  emitToUser(room.owner_id, "stage:rejected", {
    roomId,
    userId: requesterId,
    message: "Stage invitation was declined",
  });

  return {
    success: true,
    message: "Stage invitation rejected",
  };
}
