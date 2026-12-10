import { z } from "zod";

export const audioTokenParamsSchema = z.object({
  roomId: z.string().uuid("Invalid room ID format"),
});

export type AudioTokenParams = z.infer<typeof audioTokenParamsSchema>;
