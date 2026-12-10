import type { Express } from "express";
import { z } from "zod";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  MAX_AVATAR_SIZE_BYTES,
  validateAvatarContent,
  type AllowedAvatarMimeType,
} from "../lib/storage.js";

export {
  updateProfileSchema,
  profileBioSchema,
  profileInterestsSchema,
  languageLevelEnum,
} from "@speake/contracts";

export type {
  UpdateProfileInput,
  UserProfileResponse,
  PublicProfileResponse,
  AvatarUploadResponse,
  LanguageLevel,
} from "@speake/contracts";

export const publicProfileUserIdParamSchema = z.object({
  userId: z.string().uuid({ message: "Invalid user ID" }),
});

export class MissingAvatarFileError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Avatar image file is required") {
    super(message);
    this.name = "MissingAvatarFileError";
  }
}

export class InvalidAvatarFileError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Invalid image file format. Allowed formats: JPEG, PNG, WebP") {
    super(message);
    this.name = "InvalidAvatarFileError";
  }
}

export class AvatarTooLargeError extends Error {
  public readonly statusCode = 400;

  constructor(
    message = `File exceeds maximum size of ${MAX_AVATAR_SIZE_BYTES / (1024 * 1024)}MB`,
  ) {
    super(message);
    this.name = "AvatarTooLargeError";
  }
}

export function validateAvatarUpload(file: Express.Multer.File | undefined): asserts file is Express.Multer.File {
  if (!file) {
    throw new MissingAvatarFileError();
  }

  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.mimetype as AllowedAvatarMimeType)) {
    throw new InvalidAvatarFileError();
  }

  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    throw new AvatarTooLargeError();
  }

  try {
    validateAvatarContent(file);
  } catch (err) {
    throw new InvalidAvatarFileError(err instanceof Error ? err.message : "Invalid image content");
  }
}
