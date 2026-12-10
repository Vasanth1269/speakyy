import { supabaseAdmin } from "../lib/supabase.js";
import type { OnboardingInput } from "../validators/onboarding.validators.js";

export async function completeOnboarding(
  userId: string,
  input: OnboardingInput,
) {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({
      profile_image: input.profile_image,
      country: input.country,
      native_language: input.native_language,
      learning_language: input.learning_language,
      level: input.level,
      interests: input.interests,
      onboarding_completed: true,
    })
    .eq("id", userId)
    .select("*")
    .single();
  if (error) {
    throw new Error(error.message);
  }

  return data;
}