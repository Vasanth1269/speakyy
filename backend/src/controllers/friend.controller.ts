import type { RequestHandler } from "express";
import {
  FriendServiceError,
  acceptFriendRequest,
  getFriends,
  getReceivedFriendRequests,
  getRelationshipStatus,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
} from "../services/friend.service.js";
import {
  friendIdParamSchema,
  friendRequestIdParamSchema,
  relationshipUserIdParamSchema,
  sendFriendRequestSchema,
} from "../validators/friend.validators.js";
import { emitToUser } from "../realtime/socket.js";

function authenticatedUserId(request: Parameters<RequestHandler>[0]): string | null {
  return request.authenticatedUser?.id ?? null;
}

function handleFriendError(error: unknown, response: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]) {
  if (error instanceof FriendServiceError) {
    response.status(error.statusCode).json({ error: { message: error.message } });
    return;
  }
  next(error);
}

export const sendFriendRequestHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const parsed = sendFriendRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid friend request input", issues: parsed.error.issues } });
    return;
  }

  try {
    const result = await sendFriendRequest(userId, parsed.data.recipientId);
    if (result.created) {
      emitToUser(parsed.data.recipientId, "friend-request:new", {
        requestId: result.requestId,
        senderId: userId,
      });
    }
    response.status(result.created ? 201 : 200).json({ data: result });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};

export const getReceivedFriendRequestsHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const requests = await getReceivedFriendRequests(userId);
    response.status(200).json({ data: requests });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};

export const acceptFriendRequestHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const parsed = friendRequestIdParamSchema.safeParse(request.params);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid friend request ID", issues: parsed.error.issues } });
    return;
  }

  try {
    const result = await acceptFriendRequest(userId, parsed.data.requestId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};

export const rejectFriendRequestHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const parsed = friendRequestIdParamSchema.safeParse(request.params);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid friend request ID", issues: parsed.error.issues } });
    return;
  }

  try {
    const result = await rejectFriendRequest(userId, parsed.data.requestId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};

export const getFriendsHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const result = await getFriends(userId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};

export const removeFriendHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const parsed = friendIdParamSchema.safeParse(request.params);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid friend ID", issues: parsed.error.issues } });
    return;
  }

  try {
    const result = await removeFriend(userId, parsed.data.friendId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};

export const getRelationshipStatusHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const parsed = relationshipUserIdParamSchema.safeParse(request.params);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid user ID", issues: parsed.error.issues } });
    return;
  }

  try {
    const result = await getRelationshipStatus(userId, parsed.data.userId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleFriendError(error, response, next);
  }
};
