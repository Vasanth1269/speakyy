import { z } from "zod";

export const onboardingSchema = z
  .object({
    profile_image: z.string().nullable(),
    country: z.string().min(1),
    native_language: z.string().min(1),
    learning_language: z.string().min(1),
    level: z.enum(["beginner", "intermediate", "advanced"]),
    interests: z.array(z.string().min(1)).min(1),
  })
  .strict();

export type OnboardingInput = z.infer<typeof onboardingSchema>;