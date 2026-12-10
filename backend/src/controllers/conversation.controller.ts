import type { RequestHandler } from "express";
import {
  conversationIdParamSchema,
  getMessagesQuerySchema,
  sendPrivateMessageSchema,
  markConversationReadSchema,
  sayHiSchema,
  validateMessagePayload,
  validateAttachmentFile,
  InvalidMessageContentError,
  InvalidFileTypeError,
  FileTooLargeError,
} from "../validators/conversation.validators.js";
import {
  ConversationNotFoundError,
  getConversationMessages,
  InvalidCursorError,
  listUserConversations,
  NotConversationParticipantError,
  sendPrivateMessage,
  markConversationAsRead,
  sayHi,
  RecipientNotFoundError,
  SelfGreetingError,
} from "../services/conversation.service.js";
import {
  emitConversationMessage,
  emitConversationRead,
  emitPrivateMessageUnreadCountUpdated,
} from "../realtime/socket.js";
import { createSayHiNotification } from "../services/notification.service.js";

export const getConversations: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const result = await listUserConversations(userId);
    response.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getMessages: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const paramResult = conversationIdParamSchema.safeParse(request.params);
  if (!paramResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid conversation ID",
        issues: paramResult.error.issues,
      },
    });
    return;
  }

  const queryResult = getMessagesQuerySchema.safeParse(request.query);
  if (!queryResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid query parameters",
        issues: queryResult.error.issues,
      },
    });
    return;
  }

  const { conversationId } = paramResult.data;
  const { cursor, limit } = queryResult.data;

  try {
    const result = await getConversationMessages(conversationId, userId, {
      cursor,
      limit,
    });
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof ConversationNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }

    if (error instanceof NotConversationParticipantError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }

    if (error instanceof InvalidCursorError) {
      response.status(400).json({ error: { message: error.message } });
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

  const paramResult = conversationIdParamSchema.safeParse(request.params);
  if (!paramResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid conversation ID",
        issues: paramResult.error.issues,
      },
    });
    return;
  }

  const file = request.file as Express.Multer.File | undefined;

  // Validate attachment file if present
  if (file) {
    try {
      validateAttachmentFile(file);
    } catch (error) {
      if (
        error instanceof InvalidFileTypeError ||
        error instanceof FileTooLargeError
      ) {
        response.status(error.statusCode).json({ error: { message: error.message } });
        return;
      }
      throw error;
    }
  }

  // Validate body content
  let normalizedContent: string | null = null;
  try {
    const rawContent =
      typeof request.body?.content === "string" ? request.body.content : undefined;
    const { content } = validateMessagePayload(rawContent, Boolean(file));
    normalizedContent = content;
  } catch (error) {
    if (error instanceof InvalidMessageContentError) {
      response.status(error.statusCode).json({ error: { message: error.message } });
      return;
    }
    throw error;
  }

  const { conversationId } = paramResult.data;

  try {
    const result = await sendPrivateMessage(
      conversationId,
      userId,
      normalizedContent,
      file,
    );

    const messagePayload = {
      id: result.id,
      conversationId: result.conversationId,
      senderId: result.senderId,
      content: result.content,
      attachment: result.attachment,
      createdAt: result.createdAt,
    };

    // Emit Socket.IO event only after database transaction successfully commits
    emitConversationMessage(result.conversationId, messagePayload);
    void emitPrivateMessageUnreadCountUpdated(
      result.otherParticipantId,
      result.conversationId,
    );

    response.status(201).json({ message: messagePayload });
  } catch (error) {
    if (error instanceof ConversationNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }

    if (error instanceof NotConversationParticipantError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }

    next(error);
  }
};

export const markAsRead: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const paramResult = conversationIdParamSchema.safeParse(request.params);
  if (!paramResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid conversation ID",
        issues: paramResult.error.issues,
      },
    });
    return;
  }

  const bodyResult = markConversationReadSchema.safeParse(request.body);
  if (!bodyResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid request body",
        issues: bodyResult.error.issues,
      },
    });
    return;
  }

  const { conversationId } = paramResult.data;
  const { messageId } = bodyResult.data;

  try {
    const result = await markConversationAsRead(conversationId, userId, messageId);

    if (result) {
      // Deliver read-receipt event only to the original sender's authenticated connections
      emitConversationRead(result.originalSenderId, {
        conversationId: result.conversationId,
        readerId: result.readerId,
        lastReadMessageId: result.lastReadMessageId,
      });
      void emitPrivateMessageUnreadCountUpdated(
        result.readerId,
        result.conversationId,
      );

      response.status(200).json({
        conversationId: result.conversationId,
        readerId: result.readerId,
        lastReadMessageId: result.lastReadMessageId,
        updated: true,
      });
      return;
    }

    response.status(200).json({
      conversationId,
      readerId: userId,
      lastReadMessageId: null,
      updated: false,
    });
  } catch (error) {
    if (error instanceof ConversationNotFoundError) {
      response.status(404).json({ error: { message: error.message } });
      return;
    }

    if (error instanceof NotConversationParticipantError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }

    next(error);
  }
};

export const postSayHi: RequestHandler = async (request, response, next) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const bodyResult = sayHiSchema.safeParse(request.body);
  if (!bodyResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid request body",
        issues: bodyResult.error.issues,
      },
    });
    return;
  }

  const { recipientId } = bodyResult.data;

  try {
    const result = await sayHi(userId, recipientId);

    // Emit realtime event only after database operations complete successfully
    if (result.message) {
      const messagePayload = {
        id: result.message.id,
        conversationId: result.message.conversationId,
        senderId: result.message.senderId,
        content: result.message.content,
        attachment: null,
        createdAt: result.message.createdAt,
      };
      emitConversationMessage(result.conversationId, messagePayload);
      void emitPrivateMessageUnreadCountUpdated(
        result.otherParticipantId,
        result.conversationId,
      );
    }

    if (!result.alreadySent) {
      try {
        await createSayHiNotification(
          userId,
          recipientId,
          result.conversationId,
        );
      } catch (error) {
        console.error("[notification] Failed to create Say Hi notification:", error);
      }
    }

    response.status(201).json({
      conversationId: result.conversationId,
      alreadySent: result.alreadySent,
    });
  } catch (error) {
    if (error instanceof SelfGreetingError) {
      response.status(400).json({ error: { message: (error as Error).message } });
      return;
    }
    if (error instanceof RecipientNotFoundError) {
      response.status(404).json({ error: { message: (error as Error).message } });
      return;
    }
    next(error);
  }
};
