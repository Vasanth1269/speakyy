import type { CreateRoomInput } from "@speake/contracts";
import { apiRequest } from "./api";

export interface RoomUserProfile {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
}

export interface LiveRoom {
  id: string;
  title: string;
  language: string;
  owner: RoomUserProfile;
  members: RoomUserProfile[];
  member_count: number;
  status: "active";
}

export interface GetRoomsResponse {
  rooms: LiveRoom[];
}

export interface RoomRecord {
  id: string;
  owner_id: string;
  title: string;
  language: string;
  description: string | null;
  status: "active" | "ended";
  created_at: string;
}

export interface RoomMemberProfile extends RoomUserProfile {
  role: "owner" | "speaker" | "listener";
}

export interface CreateRoomResponse {
  room: RoomRecord;
  owner: RoomMemberProfile;
}

export interface JoinedRoomInfo {
  id: string;
  title: string;
  language: string;
  status: "active";
}

export interface JoinRoomResponse {
  room: JoinedRoomInfo;
  member: RoomMemberProfile;
}

export interface LeaveRoomResponse {
  success: boolean;
  message: string;
}

export async function getLiveRooms(): Promise<LiveRoom[]> {
  const response = await apiRequest<GetRoomsResponse>("/rooms");
  return response.rooms;
}

export async function createRoom(data: CreateRoomInput): Promise<CreateRoomResponse> {
  const response = await apiRequest<CreateRoomResponse>("/rooms", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return response;
}

export async function joinRoom(roomId: string): Promise<JoinRoomResponse> {
  return apiRequest<JoinRoomResponse>(`/rooms/${roomId}/join`, {
    method: "POST",
  });
}

export async function leaveRoom(roomId: string): Promise<LeaveRoomResponse> {
  return apiRequest<LeaveRoomResponse>(`/rooms/${roomId}/leave`, {
    method: "DELETE",
  });
}

export async function getLiveRoomById(roomId: string): Promise<LiveRoom | null> {
  const rooms = await getLiveRooms();
  return rooms.find((r) => r.id === roomId) ?? null;
}

export interface StageActionResponse {
  success: boolean;
  message: string;
  user?: RoomMemberProfile;
}

export async function requestStage(roomId: string): Promise<StageActionResponse> {
  return apiRequest<StageActionResponse>(`/rooms/${roomId}/stage/requests`, {
    method: "POST",
  });
}

export async function acceptStageRequest(
  roomId: string,
  userId: string,
): Promise<StageActionResponse> {
  return apiRequest<StageActionResponse>(
    `/rooms/${roomId}/stage/requests/${userId}/accept`,
    {
      method: "POST",
    },
  );
}

export async function rejectStageRequest(
  roomId: string,
  userId: string,
): Promise<StageActionResponse> {
  return apiRequest<StageActionResponse>(
    `/rooms/${roomId}/stage/requests/${userId}/reject`,
    {
      method: "POST",
    },
  );
}

export async function inviteToStage(
  roomId: string,
  userId: string,
): Promise<StageActionResponse> {
  return apiRequest<StageActionResponse>(`/rooms/${roomId}/stage/invitations`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}

export async function acceptStageInvitation(
  roomId: string,
  userId: string,
): Promise<StageActionResponse> {
  return apiRequest<StageActionResponse>(
    `/rooms/${roomId}/stage/invitations/${userId}/accept`,
    {
      method: "POST",
    },
  );
}

export async function rejectStageInvitation(
  roomId: string,
  userId: string,
): Promise<StageActionResponse> {
  return apiRequest<StageActionResponse>(
    `/rooms/${roomId}/stage/invitations/${userId}/reject`,
    {
      method: "POST",
    },
  );
}

export interface RemoveSpeakerFromStageResponse {
  room_id: string;
  user_id: string;
}

export interface RemoveRoomMemberResponse {
  room_id: string;
  user_id: string;
}

export async function removeSpeakerFromStage(
  roomId: string,
  userId: string,
): Promise<RemoveSpeakerFromStageResponse> {
  return apiRequest<RemoveSpeakerFromStageResponse>(
    `/rooms/${roomId}/members/${userId}/stage`,
    {
      method: "PATCH",
      body: JSON.stringify({ action: "remove" }),
    },
  );
}

export async function removeRoomMember(
  roomId: string,
  userId: string,
): Promise<RemoveRoomMemberResponse> {
  return apiRequest<RemoveRoomMemberResponse>(
    `/rooms/${roomId}/members/${userId}`,
    {
      method: "DELETE",
    },
  );
}

// ─── Room Chat ────────────────────────────────────────────────

export interface RoomMessage {
  id: string;
  userId: string;
  username: string;
  profileImage: string | null;
  content: string;
  createdAt: string;
}

export interface GetRoomMessagesResponse {
  messages: RoomMessage[];
}

export interface SendRoomMessageResponse {
  message: RoomMessage;
}

export async function getRoomMessages(roomId: string): Promise<RoomMessage[]> {
  const response = await apiRequest<GetRoomMessagesResponse>(`/rooms/${roomId}/messages`);
  return response.messages;
}

export async function sendRoomMessage(
  roomId: string,
  content: string,
): Promise<RoomMessage> {
  const response = await apiRequest<SendRoomMessageResponse>(`/rooms/${roomId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
  return response.message;
}

