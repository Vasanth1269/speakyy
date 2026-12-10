import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
  AllowedImageMimeType,
} from "../lib/storage.js";

export const conversationIdParamSchema = z.object({
  conversationId: z.string().uuid({ message: "Invalid conversation ID" }),
});

export const getMessagesQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return 50;
      const parsed = parseInt(val, 10);
      return Number.isNaN(parsed) ? undefined : parsed;
    })
    .pipe(z.number({ message: "Limit must be a number" }).int().positive().max(50)),
});

export type GetMessagesQueryInput = z.infer<typeof getMessagesQuerySchema>;

export const sendPrivateMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .max(5000, "Message content cannot exceed 5000 characters")
    .optional(),
});

export type SendPrivateMessageInput = z.infer<typeof sendPrivateMessageSchema>;

export const markConversationReadSchema = z.object({
  messageId: z.string().uuid({ message: "Invalid message ID" }).optional(),
});

export type MarkConversationReadInput = z.infer<typeof markConversationReadSchema>;

export const sayHiSchema = z
  .object({
    recipientId: z.string().uuid({ message: "Invalid recipient ID" }),
  })
  .strict();

export type SayHiInput = z.infer<typeof sayHiSchema>;

export class InvalidMessageContentError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Message must contain text content or an image attachment") {
    super(message);
    this.name = "InvalidMessageContentError";
  }
}

export class InvalidFileTypeError extends Error {
  public readonly statusCode = 400;

  constructor(
    message = `Unsupported file type. Allowed types: ${ALLOWED_IMAGE_MIME_TYPES.join(", ")}`,
  ) {
    super(message);
    this.name = "InvalidFileTypeError";
  }
}

export class FileTooLargeError extends Error {
  public readonly statusCode = 400;

  constructor(
    message = `File size exceeds the maximum limit of ${MAX_ATTACHMENT_SIZE_BYTES / (1024 * 1024)}MB`,
  ) {
    super(message);
    this.name = "FileTooLargeError";
  }
}

export function validateMessagePayload(
  content: string | undefined,
  hasFile: boolean,
): { content: string | null } {
  const trimmed = content?.trim();
  if (!trimmed && !hasFile) {
    throw new InvalidMessageContentError();
  }
  return {
    content: trimmed && trimmed.length > 0 ? trimmed : null,
  };
}

export function validateAttachmentFile(file: Express.Multer.File): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype as AllowedImageMimeType)) {
    throw new InvalidFileTypeError();
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new FileTooLargeError();
  }
}
