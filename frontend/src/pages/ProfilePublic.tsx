// frontend/src/pages/student/ProfilePublic.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle, ArrowLeft, MoreHorizontal, Check, Languages, Copy, RefreshCw,
} from "lucide-react";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import { resolveCountry } from "../lib/country";
import {
  getConnectionSuggestions,
  type ConnectionSuggestion,
} from "../services/connections.service";
import {
  getPublicProfile,
  type PublicProfileResponse,
} from "../services/profile.service";
import {
  getRelationshipStatus,
  sendFriendRequest,
  type RelationshipStatus,
} from "../services/friend.service";
import { ApiError } from "../services/api";
import { usePresenceStatusMap } from "../services/presence";

// ============================================================
// TYPES
// ============================================================
interface ProfileUser {
  id: string;
  username: string;
  avatarUrl?: string;
  countryCode: string;
  countryName: string | null;
  countryFlagUrl: string;
  nativeLanguage: { code: string; name: string } | null;
  learningLanguage: { code: string; name: string } | null;
  bio?: string;
  level?: string | null;
  interests: string[];
}

function toProfileUser(data: PublicProfileResponse): ProfileUser {
  const country = resolveCountry(data.country);
  return {
    id: data.id,
    username: data.username,
    avatarUrl: data.profile_image ?? undefined,
    countryCode: country.code,
    countryName: data.country?.trim() || null,
    countryFlagUrl: country.known ? country.flagUrl : "",
    nativeLanguage: toLanguagePairItem(data.native_language),
    learningLanguage: toLanguagePairItem(data.learning_language),
    bio: data.bio ?? undefined,
    level: data.level,
    interests: data.interests ?? [],
  };
}

// ============================================================
// LANGUAGE PAIR — learning side = teal (identity)
// ============================================================
function LanguagePair({
  native, learning, size = "md",
}: {
  native: { code: string; name: string } | null;
  learning: { code: string; name: string } | null;
  size?: "sm" | "md" | "lg";
}) {
  const labelSize = { sm: "text-[8px]", md: "text-[11px]", lg: "text-xs" };
  const codeSize = { sm: "text-[11px]", md: "text-sm", lg: "text-base" };

  if (!native && !learning) return null;

  return (
    <div className="flex items-center gap-2">
      {native && (
        <div>
          <p className={`font-semibold text-text-primary ${codeSize[size]}`}>
            {native.code}
          </p>
          <p className={`text-text-secondary ${labelSize[size]}`}>{native.name}</p>
        </div>
      )}
      {native && learning && (
        <span className={`text-text-muted ${size === "sm" ? "text-[10px]" : "text-xs"}`}>
          ⇄
        </span>
      )}
      {learning && (
        <div>
          <p className={`font-semibold text-secondary ${codeSize[size]}`}>
            {learning.code}
          </p>
          <p className={`text-text-secondary ${labelSize[size]}`}>
            {learning.name}
          </p>
        </div>
      )}
    </div>
  );
}

// ============================================================
// TAB PANEL COMPONENTS
// ============================================================
interface AboutTabProps {
  profile: ProfileUser;
}

function AboutTab({ profile }: AboutTabProps) {
  const hasDetails = Boolean(profile.countryName || profile.level);
  return (
    <div className="space-y-4">
      {hasDetails && (
        <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-sm">
          <div className="divide-y divide-border/40">
            {profile.countryName && (
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-text-secondary">Country</span>
                <span className="text-sm text-text-primary">{profile.countryName}</span>
              </div>
            )}
            {profile.level && (
            <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-text-secondary">Level</span>
                <span className="text-sm capitalize text-text-primary">{profile.level}</span>
            </div>
            )}
          </div>
        </div>
      )}

      {profile.interests.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-medium text-text-secondary">Interests</h3>
          <div className="flex flex-wrap gap-2">
            {profile.interests.map((interest) => (
              <span
                key={interest}
                className="rounded-full bg-surface-muted px-3 py-1.5 text-xs text-text-secondary border border-border"
              >
                {interest}
              </span>
            ))}
          </div>
        </div>
      )}
      {!hasDetails && profile.interests.length === 0 && (
        <p className="rounded-2xl border border-border bg-surface px-4 py-6 text-center text-sm text-text-secondary">
          No additional profile details provided.
        </p>
      )}
    </div>
  );
}

function LanguagesTab({ profile }: { profile: ProfileUser }) {
  const hasLanguages = profile.nativeLanguage || profile.learningLanguage;
  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-sm">
      {hasLanguages ? (
      <div className="divide-y divide-border/40">
        {profile.nativeLanguage && (
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary/10 text-secondary">
              <Languages className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-text-primary">
                {profile.nativeLanguage.name}
              </p>
              <p className="text-xs text-text-secondary">Native</p>
            </div>
          </div>
        )}
        {profile.learningLanguage && (
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary/10 text-secondary">
              <Languages className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-text-primary">
                {profile.learningLanguage.name}
              </p>
              <p className="text-xs text-text-secondary">Learning</p>
            </div>
          </div>
        )}
      </div>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-text-secondary">
          No language information provided.
        </p>
      )}
    </div>
  );
}

// ============================================================
// SUGGESTED USERS HELPERS
// ============================================================
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LANGUAGE_CODE_MAP: Record<string, string> = {
  english: "EN",
  spanish: "ES",
  french: "FR",
  german: "DE",
  italian: "IT",
  portuguese: "PT",
  japanese: "JA",
  korean: "KO",
  chinese: "ZH",
  arabic: "AR",
  hindi: "HI",
  tamil: "TA",
  russian: "RU",
  turkish: "TR",
  dutch: "NL",
  swedish: "SV",
  polish: "PL",
  indonesian: "ID",
  vietnamese: "VI",
};

function toLanguagePairItem(
  language: string | null,
): { code: string; name: string } | null {
  if (!language || !language.trim()) {
    return null;
  }
  const trimmed = language.trim();
  const code =
    LANGUAGE_CODE_MAP[trimmed.toLowerCase()] ?? trimmed.slice(0, 2).toUpperCase();
  return { code, name: trimmed };
}

// ============================================================
// MAP PATTERN (decorative teal)
// ============================================================
function MapPattern() {
  return (
    <div className="absolute inset-0 opacity-10">
      <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 0 L30 20 L50 10 L70 30 L100 15 L100 100 L0 100 Z" fill="currentColor" className="text-secondary" />
        <path d="M0 40 L40 60 L60 50 L80 70 L100 55 L100 100 L0 100 Z" fill="currentColor" className="text-secondary" />
        <path d="M0 70 L20 80 L40 75 L60 90 L80 85 L100 90 L100 100 L0 100 Z" fill="currentColor" className="text-secondary" />
      </svg>
    </div>
  );
}

// ============================================================
// MAIN PROFILE PAGE
// ============================================================
export default function ProfilePublic() {
  const navigate = useNavigate();
  const { username: routeProfileParam } = useParams<{ username?: string }>();
  const viewedUserId =
    routeProfileParam && UUID_REGEX.test(routeProfileParam)
      ? routeProfileParam
      : undefined;
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const profileRequestRef = useRef(0);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotFound, setProfileNotFound] = useState(false);
  const [relationshipStatus, setRelationshipStatus] =
    useState<RelationshipStatus>("none");
  const [sendingFriendRequest, setSendingFriendRequest] = useState(false);
  const [relationshipError, setRelationshipError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"about" | "languages">("about");
  const [copied, setCopied] = useState(false);
  const presenceByUserId = usePresenceStatusMap(profile?.id ? [profile.id] : []);
  const [suggestionsState, setSuggestionsState] = useState<{
    key: string | null;
    items: ConnectionSuggestion[];
    error: string | null;
  }>({
    key: null,
    items: [],
    error: null,
  });

  const requestKey = viewedUserId ?? "__default__";
  const suggestionsLoading = suggestionsState.key !== requestKey;
  const suggestions =
    suggestionsState.key === requestKey ? suggestionsState.items : [];
  const suggestionsError =
    suggestionsState.key === requestKey ? suggestionsState.error : null;
  const presenceBySuggestionId = usePresenceStatusMap(
    suggestions.map((suggestion) => suggestion.id),
  );

  const loadProfile = useCallback(async () => {
    const requestId = ++profileRequestRef.current;
    if (!viewedUserId) {
      setProfile(null);
      setProfileLoading(false);
      setProfileNotFound(true);
      setProfileError(null);
      setRelationshipStatus("none");
      return;
    }

    setProfileLoading(true);
    setProfileError(null);
    setProfileNotFound(false);
    setRelationshipStatus("none");
    setRelationshipError(null);
    try {
      const data = await getPublicProfile(viewedUserId);
      if (profileRequestRef.current !== requestId) return;
      setProfile(toProfileUser(data));
      try {
        const status = await getRelationshipStatus(viewedUserId);
        if (profileRequestRef.current === requestId) {
          setRelationshipStatus(status);
        }
      } catch {
        if (profileRequestRef.current === requestId) {
          setRelationshipStatus("none");
          setRelationshipError("Relationship status could not be loaded");
        }
      }
    } catch (err: unknown) {
      if (profileRequestRef.current !== requestId) return;
      setProfile(null);
      if (err instanceof ApiError && err.status === 404) {
        setProfileNotFound(true);
      } else {
        setProfileError(
          err instanceof Error ? err.message : "Failed to load profile",
        );
      }
    } finally {
      if (profileRequestRef.current === requestId) {
        setProfileLoading(false);
      }
    }
  }, [viewedUserId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const loadSuggestions = useCallback(async () => {
    setSuggestionsState({ key: null, items: [], error: null });
    try {
      const data = await getConnectionSuggestions({
        limit: 4,
        excludeUserId: viewedUserId,
      });
      setSuggestionsState({
        key: requestKey,
        items: data.slice(0, 4),
        error: null,
      });
    } catch (err: unknown) {
      setSuggestionsState({
        key: requestKey,
        items: [],
        error:
          err instanceof Error ? err.message : "Failed to load suggested users",
      });
    }
  }, [requestKey, viewedUserId]);

  useEffect(() => {
    let active = true;

    getConnectionSuggestions({
      limit: 4,
      excludeUserId: viewedUserId,
    })
      .then((data) => {
        if (!active) return;
        setSuggestionsState({
          key: requestKey,
          items: data.slice(0, 4),
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setSuggestionsState({
          key: requestKey,
          items: [],
          error:
            err instanceof Error
              ? err.message
              : "Failed to load suggested users",
        });
      });

    return () => {
      active = false;
    };
  }, [requestKey, viewedUserId]);

  const tabs = [
    { id: "about" as const, label: "About" },
    { id: "languages" as const, label: "Languages" },
  ];

  const handleCopyUsername = () => {
    if (!profile) return;
    void navigator.clipboard.writeText(profile.username);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendFriendRequest = async () => {
    if (!viewedUserId || sendingFriendRequest) return;
    setSendingFriendRequest(true);
    setRelationshipError(null);
    try {
      const result = await sendFriendRequest(viewedUserId);
      setRelationshipStatus(result.status);
    } catch (err: unknown) {
      setRelationshipError(
        err instanceof Error ? err.message : "Failed to send friend request",
      );
    } finally {
      setSendingFriendRequest(false);
    }
  };

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-background px-4 pb-24 pt-6 md:pb-8">
        <div className="mx-auto max-w-[900px] animate-pulse">
          <div className="h-[185px] rounded-b-2xl bg-surface sm:h-[220px]" />
          <div className="rounded-t-2xl bg-surface px-4 pb-6 pt-20 sm:px-6">
            <div className="h-8 w-48 rounded bg-surface-muted" />
            <div className="mt-3 h-4 w-32 rounded bg-surface-muted" />
            <div className="mt-6 h-20 rounded-2xl bg-surface-muted" />
          </div>
        </div>
      </div>
    );
  }

  if (profileNotFound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 pb-24 md:pb-8">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface px-6 py-8 text-center">
          <h1 className="text-lg font-semibold text-text-primary">Profile not found</h1>
          <p className="mt-2 text-sm text-text-secondary">
            This user profile does not exist or the profile link is invalid.
          </p>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-text-primary"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  if (profileError || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 pb-24 md:pb-8">
        <div className="w-full max-w-md rounded-2xl border border-danger/30 bg-danger/5 px-6 py-8 text-center">
          <AlertCircle className="mx-auto h-6 w-6 text-danger" />
          <h1 className="mt-3 text-lg font-semibold text-text-primary">
            Could not load profile
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {profileError ?? "The profile could not be loaded."}
          </p>
          <button
            type="button"
            onClick={() => void loadProfile()}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-text-primary"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-8">
      <div className="mx-auto w-full max-w-[900px] sm:px-4 lg:px-6">
        {/* ===== COVER — teal gradient (identity) ===== */}
        <div className="relative h-[185px] overflow-hidden bg-gradient-to-br from-secondary to-secondary/80 sm:h-[220px] sm:rounded-b-2xl md:h-[245px] lg:h-[265px]">
          <MapPattern />

          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/5" />

          <div className="relative z-10 flex items-center justify-between px-4 pt-4 sm:px-6">
            <button
              onClick={() => navigate(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/15 text-text-primary backdrop-blur-sm transition-colors hover:bg-black/25"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <button className="flex h-9 w-9 items-center justify-center rounded-full bg-black/15 text-text-primary backdrop-blur-sm transition-colors hover:bg-black/25">
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>

        </div>

        {/* ===== PROFILE BODY ===== */}
        <div className="relative -mt-1 rounded-t-2xl bg-surface px-4 pb-5 pt-[70px] sm:px-6 sm:pt-[82px] md:px-8 md:pt-[94px] lg:px-10 lg:pt-[104px]">
          {/* AVATAR */}
          <div className="absolute left-4 -top-[54px] sm:left-6 sm:-top-[64px] md:left-8 md:-top-[72px] lg:left-10 lg:-top-[80px]">
            <AvatarWithFlag
              userId={profile.id}
              username={profile.username}
              avatarUrl={profile.avatarUrl}
              countryCode={profile.countryCode}
              countryFlagUrl={profile.countryFlagUrl}
              isOnline={presenceByUserId[profile.id] === "online"}
              size="lg"
              flagPosition="bottom-left"
              avatarClassName="h-[108px] w-[108px] border-0 text-4xl ring-4 ring-surface sm:h-[128px] sm:w-[128px] sm:text-5xl md:h-[144px] md:w-[144px] md:text-6xl lg:h-[160px] lg:w-[160px] lg:text-7xl"
              flagClassName="bottom-1 left-1 h-7 w-7 border-[3px] border-secondary sm:h-8 sm:w-8 md:h-9 md:w-9"
              showCountryFlag={Boolean(profile.countryFlagUrl)}
            />
          </div>

          {/* PROFILE IDENTITY */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-[21px] font-semibold leading-none text-text-primary sm:text-2xl md:text-[26px]">
                  {profile.username}
                </h1>
              </div>

              <button
                onClick={handleCopyUsername}
                className="mt-2 flex items-center gap-1.5 text-xs text-text-secondary transition-colors hover:text-primary sm:text-sm"
              >
                @{profile.username}
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {(profile.nativeLanguage || profile.learningLanguage) && (
            <div className="mt-3">
            <LanguagePair
              native={profile.nativeLanguage}
              learning={profile.learningLanguage}
              size="md"
            />
            </div>
          )}

          {/* BIO */}
          {profile.bio && (
            <p className="mt-4 max-w-2xl text-[13px] leading-5 text-text-secondary sm:text-sm sm:leading-6">
              {profile.bio}
            </p>
          )}

          {/* TABS */}
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-primary/5 p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-3 py-2 text-[12px] font-medium transition-colors sm:text-[13px] ${
                  activeTab === tab.id
                    ? "bg-primary text-text-primary"
                    : "text-text-secondary hover:text-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {activeTab === "about" && <AboutTab profile={profile} />}
            {activeTab === "languages" && <LanguagesTab profile={profile} />}
          </div>

        </div>

        {/* ===== SECTION DIVIDER ===== */}
        <div className="my-6 px-4 sm:px-6 md:px-8 lg:px-10">
          <div className="h-px w-full bg-border/40" />
        </div>

        {/* ===== SUGGESTED FOR YOU ===== */}
        <div className="px-4 sm:px-6 md:px-8 lg:px-10">
          <h3 className="mb-3 text-sm font-medium text-text-primary">
            Suggested for You
          </h3>
          {suggestionsLoading ? (
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex w-[135px] shrink-0 flex-col items-center rounded-2xl border border-border bg-surface px-3 py-4 animate-pulse sm:w-[150px] md:w-full md:min-w-0"
                >
                  <div className="h-14 w-14 rounded-full bg-surface-muted" />
                  <div className="mt-2.5 h-4 w-20 rounded bg-surface-muted" />
                  <div className="mt-2 h-6 w-24 rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          ) : suggestionsError ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="truncate">{suggestionsError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadSuggestions()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-primary hover:text-primary"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface px-4 py-6 text-center text-sm text-text-secondary">
              No suggested language partners available right now.
            </div>
          ) : (
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4">
              {suggestions.slice(0, 4).map((user) => {
                const country = resolveCountry(user.country);
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => navigate(`/profile/${user.id}`)}
                    className="flex w-[135px] shrink-0 flex-col items-center rounded-2xl border border-border bg-surface px-3 py-4 text-center shadow-sm transition-colors hover:border-primary/40 hover:shadow-md sm:w-[150px] md:w-full md:min-w-0"
                  >
                    <div className="relative">
                      <AvatarWithFlag
                        userId={user.id}
                        username={user.username}
                        avatarUrl={user.profileImage ?? undefined}
                        countryCode={country.code}
                        countryFlagUrl={country.flagUrl}
                        isOnline={presenceBySuggestionId[user.id] === "online"}
                        size="lg"
                        showCountryFlag={country.known}
                      />
                    </div>
                    <div className="mt-2 flex max-w-full items-center justify-center gap-1">
                      <p className="max-w-[100px] truncate text-sm font-medium text-text-primary">
                        {user.username}
                      </p>
                    </div>
                    <div className="mt-2">
                      <LanguagePair
                        native={toLanguagePairItem(user.nativeLanguage)}
                        learning={toLanguagePairItem(user.learningLanguage)}
                        size="sm"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ===== SINGLE ACTION BAR ===== */}
      <div
          className="
            fixed bottom-0 left-0 right-0 z-50
            border-t border-border
            bg-surface/95
            px-4 py-3
            backdrop-blur-xl

            md:static
            md:mt-6
            md:border-t
            md:bg-transparent
            md:px-8
            md:py-5
            md:backdrop-blur-none

            lg:px-10
          "
        >
          <div className="mx-auto flex w-full max-w-[900px] items-center gap-3 sm:px-4 lg:px-6">
            {/* RELATIONSHIP STATUS */}
            <button
              type="button"
              title={relationshipError ?? undefined}
              disabled={
                sendingFriendRequest ||
                relationshipStatus !== "none"
              }
              onClick={() => void handleSendFriendRequest()}
              className={`h-11 flex-1 rounded-full border text-sm font-medium transition-colors ${
                relationshipStatus === "none" && !sendingFriendRequest
                  ? "border-primary bg-primary text-text-primary hover:bg-primary-hover"
                  : "border-border bg-surface-muted text-text-muted cursor-not-allowed"
              }`}
            >
              {sendingFriendRequest
                ? "Sending…"
                : relationshipStatus === "friends"
                  ? "Friends"
                  : relationshipStatus === "request_sent"
                    ? "Request Sent"
                    : relationshipStatus === "request_received"
                      ? "Request Received"
                      : "Add Friend"}
            </button>

            {/* SAY HI — primary action → orange */}
            <button
              type="button"
              onClick={() => navigate(`/messages/${profile.id}`)}
              className="h-11 flex-[1.2] rounded-full bg-primary text-sm font-semibold text-text-primary transition-colors hover:bg-primary-hover"
            >
              Say Hi
            </button>

            {/* MORE — secondary action → orange subtle */}
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/20"
              aria-label="More profile action"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
      </div>
    </div>
  );
}