import { z } from "zod";

export const createRoomSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(100, "Title must be at most 100 characters"),
    language: z.string().trim().min(1, "Language is required").max(50, "Language must be at most 50 characters"),
    description: z.string().trim().max(500, "Description must be at most 500 characters").optional(),
  })
  .strict();

export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const sendRoomMessageSchema = z
  .object({
    content: z.string().trim().min(1, "Message content cannot be empty"),
  })
  .strict();

export type SendRoomMessageInput = z.infer<typeof sendRoomMessageSchema>;
