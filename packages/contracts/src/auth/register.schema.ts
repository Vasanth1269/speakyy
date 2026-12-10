import { z } from "zod";

export const registerSchema = z
  .object({
    username:z.string().min(3, "Username must be at least 3 characters long"),
    email: z.email(),
    password: z.string().min(12, "Password must be at least 12 characters long"),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;