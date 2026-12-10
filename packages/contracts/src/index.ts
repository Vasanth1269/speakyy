export { registerSchema } from "./auth/register.schema.js";
export type { RegisterInput } from "./auth/register.schema.js";
export { onboardingSchema } from "./onboarding.js";
export type { OnboardingInput } from "./onboarding.js";
export { createRoomSchema, sendRoomMessageSchema } from "./room.js";
export type { CreateRoomInput, SendRoomMessageInput } from "./room.js";
export { stageInvitationSchema } from "./stage.js";
export type { StageInvitationInput } from "./stage.js";
export {
  updateProfileSchema,
  profileBioSchema,
  profileInterestsSchema,
  languageLevelEnum,
} from "./profile.js";
export type {
  UpdateProfileInput,
  UserProfileResponse,
  PublicProfileResponse,
  AvatarUploadResponse,
  LanguageLevel,
} from "./profile.js";

