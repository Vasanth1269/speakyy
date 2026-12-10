import type { RequestHandler } from "express";
import {
  NotificationServiceError,
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../services/notification.service.js";
import { notificationIdParamSchema } from "../validators/notification.validators.js";

function authenticatedUserId(request: Parameters<RequestHandler>[0]): string | null {
  return request.authenticatedUser?.id ?? null;
}

function handleNotificationError(
  error: unknown,
  response: Parameters<RequestHandler>[1],
  next: Parameters<RequestHandler>[2],
) {
  if (error instanceof NotificationServiceError) {
    response.status(error.statusCode).json({ error: { message: error.message } });
    return;
  }
  next(error);
}

export const getNotificationsHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }
  try {
    const notifications = await getNotifications(userId);
    response.status(200).json({ data: notifications });
  } catch (error) {
    handleNotificationError(error, response, next);
  }
};

export const getUnreadNotificationCountHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }
  try {
    const result = await getUnreadNotificationCount(userId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleNotificationError(error, response, next);
  }
};

export const markNotificationAsReadHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }
  const parsed = notificationIdParamSchema.safeParse(request.params);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid notification ID", issues: parsed.error.issues } });
    return;
  }
  try {
    const notification = await markNotificationAsRead(userId, parsed.data.notificationId);
    response.status(200).json({ data: notification });
  } catch (error) {
    handleNotificationError(error, response, next);
  }
};

export const markAllNotificationsAsReadHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }
  try {
    const result = await markAllNotificationsAsRead(userId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleNotificationError(error, response, next);
  }
};

export const deleteNotificationHandler: RequestHandler = async (request, response, next) => {
  const userId = authenticatedUserId(request);
  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }
  const parsed = notificationIdParamSchema.safeParse(request.params);
  if (!parsed.success) {
    response.status(400).json({ error: { message: "Invalid notification ID", issues: parsed.error.issues } });
    return;
  }
  try {
    const result = await deleteNotification(userId, parsed.data.notificationId);
    response.status(200).json({ data: result });
  } catch (error) {
    handleNotificationError(error, response, next);
  }
};
