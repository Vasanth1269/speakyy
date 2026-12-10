import { supabaseAdmin } from "../lib/supabase.js";
import {
  uploadAvatarFile,
  deleteAvatarFile,
  extractAvatarStoragePath,
} from "../lib/storage.js";
import type {
  PublicProfileResponse,
  UpdateProfileInput,
  UserProfileResponse,
} from "../validators/profile.validators.js";

export class ProfileNotFoundError extends Error {
  public readonly statusCode = 404;

  constructor(message = "Profile not found") {
    super(message);
    this.name = "ProfileNotFoundError";
  }
}

export class UsernameAlreadyTakenError extends Error {
  public readonly statusCode = 409;

  constructor(message = "Username is already taken by another user") {
    super(message);
    this.name = "UsernameAlreadyTakenError";
  }
}

export async function getMyProfile(userId: string): Promise<UserProfileResponse> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select(
      "id, username, email, profile_image, country, bio, native_language, learning_language, level, interests, onboarding_completed",
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch user profile: ${error.message}`);
  }

  if (!data) {
    throw new ProfileNotFoundError();
  }

  return {
    id: data.id,
    username: data.username,
    email: data.email,
    profile_image: data.profile_image ?? null,
    country: data.country ?? null,
    bio: data.bio ?? null,
    native_language: data.native_language ?? null,
    learning_language: data.learning_language ?? null,
    level: data.level ?? null,
    interests: Array.isArray(data.interests) ? data.interests : [],
    onboarding_completed: Boolean(data.onboarding_completed),
  };
}

export async function getPublicProfileById(
  userId: string,
): Promise<PublicProfileResponse> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select(
      "id, username, profile_image, country, bio, native_language, learning_language, level, interests",
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch public profile: ${error.message}`);
  }

  if (!data) {
    throw new ProfileNotFoundError();
  }

  return {
    id: data.id,
    username: data.username,
    profile_image: data.profile_image ?? null,
    country: data.country ?? null,
    bio: data.bio ?? null,
    native_language: data.native_language ?? null,
    learning_language: data.learning_language ?? null,
    level: data.level ?? null,
    interests: Array.isArray(data.interests) ? data.interests : [],
  };
}

export async function updateMyProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<UserProfileResponse> {
  const { data: existingProfile, error: existingError } = await supabaseAdmin
    .from("profiles")
    .select("id, username, email")
    .eq("id", userId)
    .maybeSingle();

  if (existingError) {
    throw new Error(`Failed to load user profile: ${existingError.message}`);
  }

  if (!existingProfile) {
    throw new ProfileNotFoundError();
  }

  if (input.username && input.username.toLowerCase() !== existingProfile.username.toLowerCase()) {
    const { data: conflict, error: conflictError } = await supabaseAdmin
      .from("profiles")
      .select("id, username")
      .ilike("username", input.username)
      .neq("id", userId);

    if (conflictError) {
      throw new Error(`Failed to check username uniqueness: ${conflictError.message}`);
    }

    if (conflict && conflict.length > 0) {
      throw new UsernameAlreadyTakenError("Username is already taken by another user");
    }

    try {
      await supabaseAdmin.auth.admin.updateUserById(userId, {
        user_metadata: { username: input.username },
      });
    } catch (authError) {
      console.warn("[ProfileService] Warning: Failed to sync username to auth metadata:", authError);
    }
  }

  const updates: Record<string, unknown> = {};

  if (input.username !== undefined) {
    updates.username = input.username;
  }
  if (input.country !== undefined) {
    updates.country = input.country;
  }
  if (input.bio !== undefined) {
    updates.bio = input.bio;
  }
  if (input.native_language !== undefined) {
    updates.native_language = input.native_language;
  }
  if (input.learning_language !== undefined) {
    updates.learning_language = input.learning_language;
  }
  if (input.level !== undefined) {
    updates.level = input.level;
  } else if (input.language_level !== undefined) {
    updates.level = input.language_level;
  }
  if (input.interests !== undefined) {
    updates.interests = input.interests;
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select(
      "id, username, email, profile_image, country, bio, native_language, learning_language, level, interests, onboarding_completed",
    )
    .single();

  if (updateError || !updated) {
    throw new Error(`Failed to update profile: ${updateError?.message ?? "Unknown error"}`);
  }

  return {
    id: updated.id,
    username: updated.username,
    email: updated.email,
    profile_image: updated.profile_image ?? null,
    country: updated.country ?? null,
    bio: updated.bio ?? null,
    native_language: updated.native_language ?? null,
    learning_language: updated.learning_language ?? null,
    level: updated.level ?? null,
    interests: Array.isArray(updated.interests) ? updated.interests : [],
    onboarding_completed: Boolean(updated.onboarding_completed),
  };
}

// ─── Avatar Upload ────────────────────────────────────────────────────────────

export interface AvatarUploadResult {
  profile_image: string;
}

export async function uploadUserAvatar(
  userId: string,
  file: Express.Multer.File,
): Promise<AvatarUploadResult> {
  // 1. Fetch current profile to record existing profile_image for cleanup
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("profiles")
    .select("id, profile_image")
    .eq("id", userId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to fetch profile: ${fetchError.message}`);
  }

  if (!existing) {
    throw new ProfileNotFoundError();
  }

  const previousImage = existing.profile_image as string | null;

  // 2. Upload new avatar — validateAvatarContent is called inside uploadAvatarFile
  const { publicUrl, storagePath: newStoragePath } = await uploadAvatarFile(
    userId,
    file,
  );

  // 3. Update profile_image in DB
  const { error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ profile_image: publicUrl })
    .eq("id", userId);

  if (updateError) {
    // DB failed — rollback by deleting the newly uploaded file
    await deleteAvatarFile(userId, newStoragePath);
    throw new Error(`Failed to update profile image: ${updateError.message}`);
  }

  // 4. DB succeeded — cleanup old image if it was stored in our avatars bucket
  if (previousImage) {
    const oldStoragePath = extractAvatarStoragePath(previousImage, userId);
    if (oldStoragePath) {
      // deleteAvatarFile logs durable cleanup failure internally; never throws
      await deleteAvatarFile(userId, oldStoragePath);
    }
  }

  return { profile_image: publicUrl };
}
