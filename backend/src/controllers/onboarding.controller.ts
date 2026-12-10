import type { RequestHandler } from "express";
import { onboardingSchema } from "../validators/onboarding.validators.js";
import { completeOnboarding } from "../services/onboarding.service.js";

export const patchOnboarding: RequestHandler = async (request, response, next) => {
  const result = onboardingSchema.safeParse(request.body);

  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid onboarding input",
        issues: result.error.issues,
      },
    });
    return;
  }

  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const profile = await completeOnboarding(userId, result.data);
    response.status(200).json({ data: profile });
  } catch (error) {
    next(error);
  }
};