import type { RequestHandler } from "express";
import {
  getPrivateConversationUnreadCounts,
  getPrivateMessageUnreadCount,
} from "../services/privateMessage.service.js";

export const getTotalUnreadCount: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const unreadCount = await getPrivateMessageUnreadCount(userId);
    response.status(200).json({ data: { unreadCount } });
  } catch (error) {
    next(error);
  }
};

export const getPerConversationUnreadCount: RequestHandler = async (
  request,
  response,
  next,
) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const conversations = await getPrivateConversationUnreadCounts(userId);
    response.status(200).json({ data: { conversations } });
  } catch (error) {
    next(error);
  }
};
