import { z } from "zod";

const URL_OR_LINK_REGEX =
  /(?:https?:\/\/|www\.|ftp:\/\/|[a-zA-Z0-9-]+\.(?:com|org|net|io|co|app|dev|ai|xyz|me|info|biz|edu|gov)(?:\/[^\s]*)?)/i;
const HTML_TAG_REGEX = /<[^>]+>/;
const MARKDOWN_LINK_REGEX = /\[.*?\]\(.*?\)/;

export const profileBioSchema = z
  .string()
  .max(250, "Bio cannot exceed 250 characters")
  .refine((val) => !URL_OR_LINK_REGEX.test(val), {
    message: "Bio cannot contain links or URLs",
  })
  .refine((val) => !HTML_TAG_REGEX.test(val), {
    message: "Bio cannot contain HTML tags or rich-text formatting",
  })
  .refine((val) => !MARKDOWN_LINK_REGEX.test(val), {
    message: "Bio cannot contain markdown links",
  });

export const profileInterestsSchema = z
  .array(z.string().trim().min(1, "Interest cannot be empty"))
  .max(10, "Maximum 10 interests allowed")
  .refine(
    (items) => {
      const seen = new Set<string>();
      for (const item of items) {
        const lower = item.toLowerCase();
        if (seen.has(lower)) {
          return false;
        }
        seen.add(lower);
      }
      return true;
    },
    {
      message: "Duplicate interests are not allowed",
    },
  );

export const languageLevelEnum = z.enum(["beginner", "intermediate", "advanced"]);
export type LanguageLevel = z.infer<typeof languageLevelEnum>;

export const updateProfileSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters long")
      .optional(),
    country: z.string().trim().min(1, "Country is required").optional(),
    bio: profileBioSchema.nullable().optional(),
    native_language: z
      .string()
      .trim()
      .min(1, "Native language is required")
      .optional(),
    learning_language: z
      .string()
      .trim()
      .min(1, "Learning language is required")
      .optional(),
    level: languageLevelEnum.optional(),
    language_level: languageLevelEnum.optional(),
    interests: profileInterestsSchema.optional(),
  })
  .strict()
  .refine(
    (data) => {
      const keys = Object.keys(data);
      return keys.length > 0;
    },
    {
      message: "At least one editable field must be provided",
    },
  );

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export interface UserProfileResponse {
  id: string;
  username: string;
  email: string;
  profile_image: string | null;
  country: string | null;
  bio: string | null;
  native_language: string | null;
  learning_language: string | null;
  level: string | null;
  interests: string[];
  onboarding_completed: boolean;
}

export interface PublicProfileResponse {
  id: string;
  username: string;
  profile_image: string | null;
  country: string | null;
  bio: string | null;
  native_language: string | null;
  learning_language: string | null;
  level: string | null;
  interests: string[];
}

export interface AvatarUploadResponse {
  profile_image: string;
}
