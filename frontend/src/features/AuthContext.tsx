import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { RegisterInput, UserProfileResponse } from "@speake/contracts";
import { setApiUnauthenticatedHandler } from "../services/api";
import {
  getCurrentUser,
  login,
  logout,
  refreshSession,
  register,
  type AuthUser,
  type LoginInput,
  type LoginResponse,
} from "../services/auth.service";
import { getMyProfile } from "../services/profile.service";

interface AuthState {
  user: AuthUser | null;
  profile: UserProfileResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  initialize: () => Promise<void>;
  login: (input: LoginInput) => Promise<LoginResponse>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const initializationStarted = useRef(false);

  const clearSession = useCallback(() => {
    setUser(null);
    setProfile(null);
  }, []);

  const initialize = useCallback(async () => {
    setIsLoading(true);

    try {
      await refreshSession();
      const [restoredUser, restoredProfile] = await Promise.all([
        getCurrentUser(),
        getMyProfile(),
      ]);
      setUser(restoredUser);
      setProfile(restoredProfile);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    setApiUnauthenticatedHandler(clearSession);
    return () => setApiUnauthenticatedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (initializationStarted.current) {
      return;
    }
    initializationStarted.current = true;
    void initialize();
  }, [initialize]);

  const loginWithCredentials = useCallback(async (input: LoginInput) => {
    const result = await login(input);
    setUser(result.user);
    setProfile({
      id: result.profile.id,
      username: result.profile.username ?? "",
      email: result.profile.email ?? "",
      profile_image: result.profile.profile_image,
      country: result.profile.country,
      bio: null,
      native_language: result.profile.native_language,
      learning_language: result.profile.learning_language,
      level: result.profile.level,
      interests: result.profile.interests,
      onboarding_completed: result.profile.onboarding_completed,
    });
    return result;
  }, []);

  const registerWithCredentials = useCallback(async (input: RegisterInput) => {
    const registeredUser = await register(input);
    setUser(registeredUser);

    try {
      const registeredProfile = await getMyProfile();
      setProfile(registeredProfile);
    } catch {
      setProfile(null);
    }
  }, []);

  const logoutFromSession = useCallback(async () => {
    try {
      await logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const restoredProfile = await getMyProfile();
    setProfile(restoredProfile);
  }, []);

  const value: AuthState = {
    user,
    profile,
    isAuthenticated: user !== null,
    isLoading,
    initialize,
    login: loginWithCredentials,
    register: registerWithCredentials,
    logout: logoutFromSession,
    clearSession,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
