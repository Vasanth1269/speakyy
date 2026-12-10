import type { RequestHandler } from "express";
import { generateRoomAudioToken } from "../services/audio.service.js";
import {
  NotRoomMemberError,
  RoomNotActiveError,
  RoomNotFoundError,
} from "../services/room.service.js";

/**
 * POST /api/v1/rooms/:roomId/audio/token
 * Generate LiveKit token for authenticated room member
 */
export const postAudioToken: RequestHandler = async (
  request,
  response,
  next,
) => {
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
    const result = await generateRoomAudioToken(roomId, userId);
    response.status(200).json({
      token: result.token,
      url: result.url,
    });
  } catch (error) {
    if (error instanceof RoomNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }
    if (error instanceof RoomNotActiveError) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    if (error instanceof NotRoomMemberError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }
    next(error);
  }
};
