import { z } from "zod";

export const stageInvitationSchema = z
  .object({
    user_id: z.string().uuid("Invalid user ID"),
  })
  .strict();

export type StageInvitationInput = z.infer<typeof stageInvitationSchema>;
