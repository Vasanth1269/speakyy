import type { RegisterInput } from "@speake/contracts";
import type { Session, User } from "@supabase/supabase-js";
import { supabaseAdmin, supabaseAuth } from "../lib/supabase.js";
import type { LoginInput } from "../validators/auth.validators.js";

export class RegistrationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "RegistrationError";
  }
}

export async function registerUser(input: RegisterInput): Promise<Session> {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      username: input.username,
    },
  });

  if (error) {
    if (error.code === "email_exists") {
      throw new RegistrationError(
        "An account with this email already exists",
        409,
      );
    }

    if (
      error.status !== undefined &&
      error.status >= 400 &&
      error.status < 500
    ) {
      throw new RegistrationError(
        "Registration details were rejected",
        400,
      );
    }

    throw new Error("Supabase Auth registration failed");
  }

  if (!data.user) {
    throw new Error("Supabase Auth did not return the created user");
  }

  const { data: sessionData, error: sessionError } =
    await supabaseAuth.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

  if (sessionError || !sessionData.session || !sessionData.user) {
    throw new AuthenticationError("Automatic login failed after registration");
  }

  return sessionData.session;
}

export class AuthenticationError extends Error {
  public readonly statusCode = 401;

  constructor(message = "Authentication failed") {
    super(message);
    this.name = "AuthenticationError";
  }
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

export async function loginUser(
  input: LoginInput,
): Promise<{ session: Session; profile: AuthProfile }> {
  const { data, error } = await supabaseAuth.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (error || !data.session || !data.user) {
    throw new AuthenticationError("Invalid email or password");
  }

  const { data: profileData, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .maybeSingle();

  const profile: AuthProfile = profileData
    ? {
        id: profileData.id,
        username: profileData.username ?? null,
        email: profileData.email ?? null,
        onboarding_completed: Boolean(profileData.onboarding_completed),
        country: profileData.country ?? null,
        native_language: profileData.native_language ?? null,
        learning_language: profileData.learning_language ?? null,
        level: profileData.level ?? null,
        interests: Array.isArray(profileData.interests) ? profileData.interests : [],
        profile_image: profileData.profile_image ?? null,
      }
    : {
        id: data.user.id,
        username: (data.user.user_metadata?.username as string | undefined) ?? null,
        email: data.user.email ?? null,
        onboarding_completed: false,
        country: null,
        native_language: null,
        learning_language: null,
        level: null,
        interests: [],
        profile_image: null,
      };

  if (profileError && profileError.code !== "PGRST116") {
    throw new AuthenticationError("Unable to load user profile");
  }

  return { session: data.session, profile };
}

export async function refreshUserSession(
  refreshToken: string,
): Promise<Session> {
  const { data, error } = await supabaseAuth.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session) {
    throw new AuthenticationError("Authentication session expired");
  }

  return data.session;
}

export async function getAuthenticatedUser(
  accessToken: string,
): Promise<User> {
  const { data, error } = await supabaseAuth.auth.getUser(accessToken);

  if (error || !data.user) {
    throw new AuthenticationError("Authentication required");
  }

  return data.user;
}

export async function logoutUser(
  accessToken: string | undefined,
  refreshToken: string | undefined,
): Promise<void> {
  let currentAccessToken = accessToken;

  if (!currentAccessToken && refreshToken) {
    try {
      const session = await refreshUserSession(refreshToken);
      currentAccessToken = session.access_token;
    } catch (error) {
      if (!(error instanceof AuthenticationError)) {
        throw error;
      }
    }
  }

  if (!currentAccessToken) {
    return;
  }

  let user: User;

  try {
    user = await getAuthenticatedUser(currentAccessToken);
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return;
    }

    throw error;
  }

  await supabaseAdmin.auth.admin.signOut(user.id, "global");
}