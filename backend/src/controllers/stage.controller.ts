import type { RequestHandler } from "express";
import { stageInvitationSchema } from "../validators/stage.validators.js";
import {
  acceptStageInvite,
  acceptStageRequest,
  ForbiddenStageActionError,
  InvalidStageStateError,
  inviteToStage,
  NotRoomOwnerError,
  rejectStageInvite,
  rejectStageRequest,
  requestStage,
  StageCooldownActiveError,
} from "../services/stage.service.js";
import {
  NotRoomMemberError,
  RoomNotActiveError,
  RoomNotFoundError,
} from "../services/room.service.js";

function handleStageError(error: unknown, response: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]): void {
  if (error instanceof RoomNotFoundError) {
    response.status(404).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof RoomNotActiveError || error instanceof InvalidStageStateError) {
    response.status(400).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof NotRoomMemberError || error instanceof NotRoomOwnerError || error instanceof ForbiddenStageActionError) {
    response.status(403).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof StageCooldownActiveError) {
    response.status(429).json({ error: { message: error.message } });
    return;
  }
  next(error);
}

/**
 * POST /api/v1/rooms/:roomId/stage/requests
 * Listener requests stage access
 */
export const postStageRequest: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId } = request.params;
  if (!roomId || typeof roomId !== "string" || !roomId.trim()) {
    response.status(400).json({ error: { message: "Invalid room ID" } });
    return;
  }

  try {
    const result = await requestStage(roomId, userId);
    response.status(200).json(result);
  } catch (error) {
    handleStageError(error, response, next);
  }
};

/**
 * POST /api/v1/rooms/:roomId/stage/requests/:userId/accept
 * Room owner accepts stage request from a listener
 */
export const postAcceptStageRequest: RequestHandler = async (request, response, next) => {
  const requesterId = request.authenticatedUser?.id;
  if (!requesterId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId, userId } = request.params;
  if (!roomId || typeof roomId !== "string" || !userId || typeof userId !== "string") {
    response.status(400).json({ error: { message: "Room ID and user ID are required" } });
    return;
  }

  try {
    const result = await acceptStageRequest(roomId, requesterId, userId);
    response.status(200).json(result);
  } catch (error) {
    handleStageError(error, response, next);
  }
};

/**
 * POST /api/v1/rooms/:roomId/stage/requests/:userId/reject
 * Room owner rejects stage request from a listener
 */
export const postRejectStageRequest: RequestHandler = async (request, response, next) => {
  const requesterId = request.authenticatedUser?.id;
  if (!requesterId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId, userId } = request.params;
  if (!roomId || typeof roomId !== "string" || !userId || typeof userId !== "string") {
    response.status(400).json({ error: { message: "Room ID and user ID are required" } });
    return;
  }

  try {
    const result = await rejectStageRequest(roomId, requesterId, userId);
    response.status(200).json(result);
  } catch (error) {
    handleStageError(error, response, next);
  }
};

/**
 * POST /api/v1/rooms/:roomId/stage/invitations
 * Room owner invites a specific listener to stage
 */
export const postStageInvitation: RequestHandler = async (request, response, next) => {
  const requesterId = request.authenticatedUser?.id;
  if (!requesterId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId } = request.params;
  if (!roomId || typeof roomId !== "string") {
    response.status(400).json({ error: { message: "Invalid room ID" } });
    return;
  }

  const parseResult = stageInvitationSchema.safeParse(request.body);
  if (!parseResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid stage invitation input",
        issues: parseResult.error.issues,
      },
    });
    return;
  }

  try {
    const result = await inviteToStage(roomId, requesterId, parseResult.data.user_id);
    response.status(200).json(result);
  } catch (error) {
    handleStageError(error, response, next);
  }
};

/**
 * POST /api/v1/rooms/:roomId/stage/invitations/:userId/accept
 * Listener accepts stage invitation
 */
export const postAcceptStageInvitation: RequestHandler = async (request, response, next) => {
  const requesterId = request.authenticatedUser?.id;
  if (!requesterId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId, userId } = request.params;
  if (!roomId || typeof roomId !== "string" || !userId || typeof userId !== "string") {
    response.status(400).json({ error: { message: "Room ID and user ID are required" } });
    return;
  }

  try {
    const result = await acceptStageInvite(roomId, requesterId, userId);
    response.status(200).json(result);
  } catch (error) {
    handleStageError(error, response, next);
  }
};

/**
 * POST /api/v1/rooms/:roomId/stage/invitations/:userId/reject
 * Listener rejects stage invitation
 */
export const postRejectStageInvitation: RequestHandler = async (request, response, next) => {
  const requesterId = request.authenticatedUser?.id;
  if (!requesterId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const { roomId, userId } = request.params;
  if (!roomId || typeof roomId !== "string" || !userId || typeof userId !== "string") {
    response.status(400).json({ error: { message: "Room ID and user ID are required" } });
    return;
  }

  try {
    const result = await rejectStageInvite(roomId, requesterId, userId);
    response.status(200).json(result);
  } catch (error) {
    handleStageError(error, response, next);
  }
};
