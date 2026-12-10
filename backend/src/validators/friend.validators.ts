import { z } from "zod";

export const sendFriendRequestSchema = z.object({
  recipientId: z.string().uuid({ message: "Invalid recipient ID" }),
}).strict();

export const friendRequestIdParamSchema = z.object({
  requestId: z.string().uuid({ message: "Invalid friend request ID" }),
});

export const friendIdParamSchema = z.object({
  friendId: z.string().uuid({ message: "Invalid friend ID" }),
});

export const relationshipUserIdParamSchema = z.object({
  userId: z.string().uuid({ message: "Invalid user ID" }),
});
