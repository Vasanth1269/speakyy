import { onboardingSchema, type OnboardingInput } from "@speake/contracts";
import { apiRequest } from "./api";

export type OnboardingProfile = {
  id: string;
  profile_image: string | null;
  country: string;
  native_language: string;
  learning_language: string;
  level: "beginner" | "intermediate" | "advanced";
  interests: string[];
  onboarding_completed: boolean;
};

export async function submitOnboarding(input: OnboardingInput): Promise<OnboardingProfile> {
  const validationResult = onboardingSchema.safeParse(input);

  if (!validationResult.success) {
    throw new Error(
      validationResult.error.issues[0]?.message ?? "Please complete all required onboarding fields." ,
    );
  }

  const response = await apiRequest<{ data: OnboardingProfile }>('/onboarding', {
    method: 'PATCH',
    body: JSON.stringify(validationResult.data),
  });

  return response.data;
}
