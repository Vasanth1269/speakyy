import type { RequestHandler } from "express";
import { createRoomSchema, stageActionSchema } from "../validators/room.validators.js";
import {
  createRoom,
  getActiveRooms,
  getActiveRoomById,
  InvalidTargetRoleError,
  joinRoom,
  leaveRoom,
  NotRoomMemberError,
  NotRoomOwnerError,
  OwnerCannotTargetSelfError,
  removeListenerFromRoom,
  removeSpeakerFromStage,
  RoomNotActiveError,
  RoomNotFoundError,
} from "../services/room.service.js";
import { emitToAll, emitToRoom } from "../realtime/socket.js";
import { createRoomCreatedNotifications } from "../services/notification.service.js";

export const postRoom: RequestHandler = async (request, response, next) => {
  const result = createRoomSchema.safeParse(request.body);

  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid room input",
        issues: result.error.issues,
      },
    });
    return;
  }

  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const { room, owner } = await createRoom(userId, result.data);
    try {
      await createRoomCreatedNotifications(userId, room.id, room.title);
    } catch (error) {
      console.error("[notification] Failed to create room notifications:", error);
    }
    const liveRoom = await getActiveRoomById(room.id);
    if (liveRoom) {
      emitToAll("room:created", liveRoom);
    }
    response.status(201).json({ room, owner });
  } catch (error) {
    next(error);
  }
};

export const getRooms: RequestHandler = async (_request, response, next) => {
  try {
    const rooms = await getActiveRooms();
    response.status(200).json({ rooms });
  } catch (error) {
    next(error);
  }
};

export const postJoinRoom: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId } = request.params;
  if (!roomId || typeof roomId !== "string" || roomId.trim() === "") {
    response.status(400).json({ error: { message: "Invalid room ID" } });
    return;
  }

  try {
    const result = await joinRoom(roomId, userId);
    emitToRoom(roomId, "room:member-joined", {
      roomId,
      user: result.member,
    });
    const liveRoom = await getActiveRoomById(roomId);
    if (liveRoom) {
      emitToAll("room:updated", liveRoom);
    }
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof RoomNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }
    if (error instanceof RoomNotActiveError) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    next(error);
  }
};

export const deleteLeaveRoom: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId } = request.params;
  if (!roomId || typeof roomId !== "string" || roomId.trim() === "") {
    response.status(400).json({ error: { message: "Invalid room ID" } });
    return;
  }

  try {
    const result = await leaveRoom(roomId, userId);
    emitToRoom(roomId, "room:member-left", {
      roomId,
      userId,
    });
    if (result.roomClosed) {
      emitToAll("room:closed", { roomId });
    } else {
      const liveRoom = await getActiveRoomById(roomId);
      if (liveRoom) {
        emitToAll("room:updated", liveRoom);
      }
    }
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof RoomNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }
    if (error instanceof NotRoomMemberError) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    next(error);
  }
};

export const patchRemoveSpeakerFromStage: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId, userId: targetUserId } = request.params;
  if (!roomId || typeof roomId !== "string" || roomId.trim() === "") {
    response.status(400).json({ error: { message: "Invalid room ID" } });
    return;
  }

  if (!targetUserId || typeof targetUserId !== "string" || targetUserId.trim() === "") {
    response.status(400).json({ error: { message: "Invalid user ID" } });
    return;
  }

  const result = stageActionSchema.safeParse(request.body);
  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid action. Expected { \"action\": \"remove\" }",
        issues: result.error.issues,
      },
    });
    return;
  }

  try {
    const data = await removeSpeakerFromStage(roomId, userId, targetUserId);
    emitToRoom(roomId, "stage:removed", {
      roomId,
      userId: targetUserId,
    });
    const liveRoom = await getActiveRoomById(roomId);
    if (liveRoom) {
      emitToAll("room:updated", liveRoom);
    }
    response.status(200).json(data);
  } catch (error) {
    if (error instanceof RoomNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }
    if (error instanceof NotRoomOwnerError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }
    if (
      error instanceof RoomNotActiveError ||
      error instanceof NotRoomMemberError ||
      error instanceof InvalidTargetRoleError ||
      error instanceof OwnerCannotTargetSelfError
    ) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    next(error);
  }
};

export const deleteRemoveMemberFromRoom: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId, userId: targetUserId } = request.params;
  if (!roomId || typeof roomId !== "string" || roomId.trim() === "") {
    response.status(400).json({ error: { message: "Invalid room ID" } });
    return;
  }

  if (!targetUserId || typeof targetUserId !== "string" || targetUserId.trim() === "") {
    response.status(400).json({ error: { message: "Invalid user ID" } });
    return;
  }

  try {
    const data = await removeListenerFromRoom(roomId, userId, targetUserId);
    emitToRoom(roomId, "room:member-removed", {
      roomId,
      userId: targetUserId,
    });
    const liveRoom = await getActiveRoomById(roomId);
    if (liveRoom) {
      emitToAll("room:updated", liveRoom);
    }
    response.status(200).json(data);
  } catch (error) {
    if (error instanceof RoomNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }
    if (error instanceof NotRoomOwnerError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }
    if (
      error instanceof RoomNotActiveError ||
      error instanceof NotRoomMemberError ||
      error instanceof InvalidTargetRoleError ||
      error instanceof OwnerCannotTargetSelfError
    ) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    next(error);
  }
};


