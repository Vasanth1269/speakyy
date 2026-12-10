import type {
  PublicProfileResponse,
  UpdateProfileInput,
  UserProfileResponse,
} from "@speake/contracts";
import { apiRequest } from "./api.js";

interface ProfileApiResponse {
  data: UserProfileResponse;
}

interface AvatarApiResponse {
  data: { profile_image: string };
}

export const PROFILE_AVATAR_UPDATED_EVENT = "speake:profile-avatar-updated";

export function notifyProfileAvatarUpdated(profileImage: string): void {
  window.dispatchEvent(
    new CustomEvent<string>(PROFILE_AVATAR_UPDATED_EVENT, {
      detail: profileImage,
    }),
  );
}

export function subscribeToProfileAvatarUpdates(
  listener: (profileImage: string) => void,
): () => void {
  const handleUpdate = (event: Event) => {
    const customEvent = event as CustomEvent<string>;
    listener(customEvent.detail);
  };

  window.addEventListener(PROFILE_AVATAR_UPDATED_EVENT, handleUpdate);
  return () => {
    window.removeEventListener(PROFILE_AVATAR_UPDATED_EVENT, handleUpdate);
  };
}

export async function getMyProfile(): Promise<UserProfileResponse> {
  const response = await apiRequest<ProfileApiResponse>("/profile/me");
  return response.data;
}

export async function getPublicProfile(
  userId: string,
): Promise<PublicProfileResponse> {
  const response =
    await apiRequest<{ data: PublicProfileResponse }>(`/profile/${userId}`);
  return response.data;
}

export async function updateMyProfile(
  input: UpdateProfileInput,
): Promise<UserProfileResponse> {
  const response = await apiRequest<ProfileApiResponse>("/profile/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return response.data;
}

/**
 * Upload a new profile avatar.
 * Sends multipart/form-data with field name "avatar".
 * The browser sets the Content-Type boundary automatically.
 */
export async function uploadAvatar(
  file: File,
): Promise<{ profile_image: string }> {
  const form = new FormData();
  form.append("avatar", file);
  const response = await apiRequest<AvatarApiResponse>("/profile/me/avatar", {
    method: "POST",
    body: form,
  });
  return response.data;
}

export type {
  PublicProfileResponse,
  UpdateProfileInput,
  UserProfileResponse,
};
