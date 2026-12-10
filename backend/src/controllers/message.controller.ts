import type { RequestHandler } from "express";
import { sendRoomMessageSchema } from "../validators/room.validators.js";
import {
  getRoomMessages,
  sendRoomMessage,
} from "../services/message.service.js";
import {
  NotRoomMemberError,
  RoomNotActiveError,
  RoomNotFoundError,
} from "../services/room.service.js";

export const getMessages: RequestHandler = async (request, response, next) => {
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
    const messages = await getRoomMessages(roomId, userId);
    response.status(200).json({ messages });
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

export const postMessage: RequestHandler = async (request, response, next) => {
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

  const result = sendRoomMessageSchema.safeParse(request.body);
  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid message input",
        issues: result.error.issues,
      },
    });
    return;
  }

  try {
    const message = await sendRoomMessage(roomId, userId, result.data.content);
    response.status(201).json({ message });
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
