import type { RegisterInput } from "@speake/contracts";
import { apiRequest } from "./api";
import { clearPrivateMessageUnreadCounts } from "./privateUnread.service";
import { clearUnreadNotificationCount } from "./notification.service";
import { disconnectSocket } from "./socket";
import { clearPresenceState } from "./presence";

export interface AuthUser {
  id: string;
  email?: string | null;
  username?: string;
  user_metadata?: Record<string, unknown>;
}

export interface AuthProfile {
  id: string;
  username: string | null;
  email: string | null;
  onboarding_completed: boolean;
  country: string | null;
  native_language: string | null;
  learning_language: string | null;
  level: string | null;
  interests: string[];
  profile_image: string | null;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
  profile: AuthProfile;
}

interface RegisterResponse {
  data: AuthUser;
}

interface UserResponse {
  data: {
    user: AuthUser;
  };
}

interface LoginApiResponse {
  data: LoginResponse;
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  const response = await apiRequest<RegisterResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return response.data;
}

export async function login(input: LoginInput): Promise<LoginResponse> {
  clearPrivateMessageUnreadCounts();
  const response = await apiRequest<LoginApiResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });

  clearUnreadNotificationCount();
  return response.data;
}

export async function refreshSession(): Promise<void> {
  await apiRequest<{ data: { authenticated: boolean } }>("/auth/refresh", {
    method: "POST",
  });
}

export async function logout(): Promise<void> {
  await apiRequest<void>("/auth/logout", {
    method: "POST",
  });
  clearPrivateMessageUnreadCounts();
  clearUnreadNotificationCount();
  clearPresenceState();
  disconnectSocket();
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await apiRequest<UserResponse>("/auth/me");
  return response.data.user;
}
