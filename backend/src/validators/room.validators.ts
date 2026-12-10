import { z } from "zod";

export { createRoomSchema, sendRoomMessageSchema } from "@speake/contracts";
export type { CreateRoomInput, SendRoomMessageInput } from "@speake/contracts";

export const stageActionSchema = z.object({
  action: z.literal("remove", {
    message: "Action must be 'remove'",
  }),
});

export type StageActionInput = z.infer<typeof stageActionSchema>;
