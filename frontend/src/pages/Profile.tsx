// frontend/src/pages/student/Profile.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pencil, Settings, Mic, Flame, Calendar } from "lucide-react";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import {
  getMyProfile,
  subscribeToProfileAvatarUpdates,
} from "../services/profile.service";
import { getFriends } from "../services/friend.service";
import { usePresenceStatusMap } from "../services/presence";

// ============================================================
// TYPES
// ============================================================
interface ProfileData {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  country: {
    code: string;
    name: string;
    flagUrl: string;
  };
  nativeLanguage: {
    code: string;
    name: string;
  };
  learningLanguages: {
    code: string;
    name: string;
  }[];
  bio: string;
  interests: string[];
  connectionsCount: number;
  roomsJoined: number;
  streak: number;
  memberSince: Date;
}

const COUNTRY_CODE_MAP: Record<string, string> = {
  "united states": "us",
  usa: "us",
  "united kingdom": "gb",
  uk: "gb",
  canada: "ca",
  australia: "au",
  india: "in",
  japan: "jp",
  "south korea": "kr",
  china: "cn",
  france: "fr",
  germany: "de",
  spain: "es",
  italy: "it",
  brazil: "br",
  mexico: "mx",
  "south africa": "za",
  nigeria: "ng",
  egypt: "eg",
  "saudi arabia": "sa",
  turkey: "tr",
  russia: "ru",
  netherlands: "nl",
  sweden: "se",
  norway: "no",
  denmark: "dk",
  finland: "fi",
  poland: "pl",
  indonesia: "id",
  philippines: "ph",
  vietnam: "vi",
  thailand: "th",
  malaysia: "my",
  singapore: "sg",
  "new zealand": "nz",
  ireland: "ie",
  switzerland: "ch",
  austria: "at",
  belgium: "be",
  portugal: "pt",
  greece: "gr",
  "united arab emirates": "ae",
  uae: "ae",
  argentina: "ar",
  colombia: "co",
  chile: "cl",
  peru: "pe",
  pakistan: "pk",
  bangladesh: "bd",
};

function resolveCountry(country: string | null | undefined): {
  code: string;
  name: string;
  flagUrl: string;
} {
  if (!country || !country.trim()) {
    return { code: "UN", name: "Earth", flagUrl: "https://flagcdn.com/w40/un.png" };
  }
  const trimmed = country.trim();
  if (trimmed.length === 2) {
    const code = trimmed.toLowerCase();
    return {
      code: code.toUpperCase(),
      name: country,
      flagUrl: `https://flagcdn.com/w40/${code}.png`,
    };
  }
  const mappedCode = COUNTRY_CODE_MAP[trimmed.toLowerCase()] || "un";
  return {
    code: mappedCode.toUpperCase(),
    name: trimmed,
    flagUrl: `https://flagcdn.com/w40/${mappedCode}.png`,
  };
}

// ============================================================
// STATS CARD — stats icons stay teal (identity)
// ============================================================
interface StatsCardProps {
  icon: React.ReactNode;
  value: number;
  label: string;
}

function StatsCard({ icon, value, label }: StatsCardProps) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10">
        {icon}
      </div>
      <div>
        <p className="text-lg font-semibold text-text-primary">{value}</p>
        <p className="text-xs text-text-secondary">{label}</p>
      </div>
    </div>
  );
}

// ============================================================
// LANGUAGE ITEM — native label = teal (identity)
// ============================================================
interface LanguageItemProps {
  language: { code: string; name: string };
  type: "native" | "learning";
}

function LanguageItem({ language, type }: LanguageItemProps) {
  const getFlagEmoji = (code: string): string => {
    const countryMap: Record<string, string> = {
      TA: "🇮🇳", EN: "🇬🇧", ES: "🇪🇸", FR: "🇫🇷", DE: "🇩🇪",
      IT: "🇮🇹", JP: "🇯🇵", CN: "🇨🇳", KR: "🇰🇷", IN: "🇮🇳",
      RU: "🇷🇺", BR: "🇧🇷", NL: "🇳🇱", SE: "🇸🇪", NO: "🇳🇴",
      DK: "🇩🇰", FI: "🇫🇮", TR: "🇹🇷",
    };
    return countryMap[code.toUpperCase()] || "🌍";
  };

  return (
    <div className="flex items-center justify-between border-b border-border/40 px-4 py-3 last:border-0">
      <div className="flex items-center gap-3">
        <span className="text-2xl">{getFlagEmoji(language.code)}</span>
        <span className="text-sm font-medium text-text-primary">
          {language.name}
        </span>
      </div>
      <span
        className={`text-xs font-medium ${
          type === "native" ? "text-secondary" : "text-text-secondary"
        }`}
      >
        {type === "native" ? "Native" : "Learning"}
      </span>
    </div>
  );
}

// ============================================================
// INTEREST TAG
//   matched=true  → teal (identity: "this is your interest")
//   default       → muted chip, hover = orange (action preview)
// ============================================================
interface InterestTagProps {
  label: string;
  matched?: boolean;
}

function InterestTag({ label, matched = false }: InterestTagProps) {
  return (
    <span
      className={`
        rounded-full px-3 py-1.5 text-xs font-medium transition-colors
        ${
          matched
            ? "bg-secondary/15 text-secondary border border-secondary/20"
            : "bg-surface-muted text-text-secondary border border-border hover:bg-primary/5 hover:border-primary/20 hover:text-primary"
        }
      `}
    >
      {label}
    </span>
  );
}

// ============================================================
// MAIN PROFILE PAGE
// ============================================================
export default function ProfilePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const presenceByUserId = usePresenceStatusMap(profile ? [profile.id] : []);

  const fetchProfile = useCallback(async () => {
    const [data, friends] = await Promise.all([getMyProfile(), getFriends()]);
    const countryInfo = resolveCountry(data.country);
    return {
      id: data.id,
      name: data.username,
      username: data.username,
      avatarUrl: data.profile_image || undefined,
      country: countryInfo,
      nativeLanguage: {
        code: data.native_language
          ? data.native_language.slice(0, 2).toUpperCase()
          : "EN",
        name: data.native_language || "English",
      },
      learningLanguages: data.learning_language
        ? [
            {
              code: data.learning_language.slice(0, 2).toUpperCase(),
              name: data.learning_language,
            },
          ]
        : [{ code: "EN", name: "English" }],
      bio:
        data.bio ||
        "No bio added yet. Tell other language learners about yourself!",
      interests:
        Array.isArray(data.interests) && data.interests.length > 0
          ? data.interests
          : ["Languages", "Culture"],
      connectionsCount: friends.length,
      roomsJoined: 0,
      streak: 1,
      memberSince: new Date(),
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    fetchProfile()
      .then((data) => {
        if (isMounted) setProfile(data);
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setLoadError(
            error instanceof Error ? error.message : "Failed to load profile",
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [fetchProfile]);

  useEffect(() => {
    return subscribeToProfileAvatarUpdates((profileImage) => {
      setProfile((currentProfile) =>
        currentProfile
          ? { ...currentProfile, avatarUrl: profileImage }
          : currentProfile,
      );
    });
  }, []);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto w-full max-w-[820px] px-4 py-6 md:px-8 md:py-8">
          <div className="mb-6 flex items-center justify-between">
            <div className="h-8 w-36 rounded-md bg-surface animate-pulse" />
            <div className="h-8 w-8 rounded-lg bg-surface animate-pulse" />
          </div>
          <div className="space-y-6">
            <div className="h-44 rounded-xl border border-border bg-surface p-6 animate-pulse" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-20 rounded-xl border border-border bg-surface animate-pulse" />
              <div className="h-20 rounded-xl border border-border bg-surface animate-pulse" />
            </div>
            <div className="h-32 rounded-2xl border border-border bg-surface p-5 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-2xl border border-danger/30 bg-danger/5 px-6 py-8 text-center">
          <h1 className="text-lg font-semibold text-text-primary">
            Could not load profile
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {loadError ?? "Profile data is unavailable."}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setLoadError(null);
              fetchProfile()
                .then(setProfile)
                .catch((error: unknown) => {
                  setLoadError(
                    error instanceof Error
                      ? error.message
                      : "Failed to load profile",
                  );
                })
                .finally(() => setIsLoading(false));
            }}
            className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-text-primary hover:bg-primary-hover"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[820px] px-4 py-6 md:px-8 md:py-8">
        {/* ===== HEADER ===== */}
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-text-primary md:text-3xl">
            My Profile
          </h1>
          <Link
            to="/settings"
            className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-primary/10 hover:text-primary"
            aria-label="Settings"
          >
            <Settings className="h-5 w-5" />
          </Link>
        </div>

        {/* ===== PROFILE HEADER ===== */}
        <div className="mb-6 rounded-xl border border-border bg-surface p-6 shadow-sm">
          <div className="flex flex-col items-center gap-5 md:flex-row md:items-start md:gap-6">
            {/* Avatar */}
            <div className="shrink-0">
              <AvatarWithFlag
                userId={profile.id}
                username={profile.username}
                avatarUrl={profile.avatarUrl}
                countryCode={profile.country.code}
                countryFlagUrl={profile.country.flagUrl}
                isOnline={presenceByUserId[profile.id] === "online"}
                size="lg"
                showCountryFlag
              />
              
            </div>

            {/* User Info */}
            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-col items-center gap-1 md:flex-row md:items-start md:gap-2">
                <h2 className="text-xl font-semibold text-text-primary md:text-2xl">
                  {profile.name}
                </h2>
                {/* Online — teal (identity) */}
                {presenceByUserId[profile.id] === "online" && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-secondary" />
                    <span className="text-xs text-secondary">Online</span>
                  </span>
                )}
              </div>
              <p className="text-sm text-text-secondary">@{profile.username}</p>

              {/* Language Pair — learning side = teal (identity) */}
              <div className="mt-3 flex items-center justify-center gap-2 md:justify-start">
                <span className="text-sm font-medium text-text-primary">
                  {profile.nativeLanguage.name}
                </span>
                <span className="text-sm text-text-secondary">⇄</span>
                <span className="text-sm font-medium text-secondary">
                  {profile.learningLanguages.map((l) => l.name).join(", ")}
                </span>
              </div>

              {/* Stats */}
              <div className="mt-4 flex items-center justify-center gap-6 md:justify-start">
                <button
                  type="button"
                  onClick={() => navigate("/friends")}
                  className="text-center transition-opacity hover:opacity-80"
                  aria-label={`View ${profile.connectionsCount} friends`}
                >
                  <p className="text-sm font-semibold text-text-primary">
                    {profile.connectionsCount}
                  </p>
                  <p className="text-xs text-text-secondary">Friends</p>
                </button>
                <div className="h-6 w-px bg-border" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-text-primary">
                    {profile.roomsJoined}
                  </p>
                  <p className="text-xs text-text-secondary">Rooms Joined</p>
                </div>
                <div className="h-6 w-px bg-border" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-text-primary">
                    {profile.streak}
                  </p>
                  <p className="text-xs text-text-secondary">Day Streak</p>
                </div>
              </div>
            </div>

            {/* Edit Profile — ACTION → orange */}
            <button
              onClick={() => navigate("/profile/edit")}
              className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-text-primary transition-colors hover:bg-primary-hover shadow-sm shadow-primary/20"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
          </div>

          {/* Member Since */}
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-text-secondary md:justify-start">
            <Calendar className="h-3.5 w-3.5" />
            <span>Member since {formatDate(profile.memberSince)}</span>
          </div>
        </div>

        {/* ===== ACTIVITY STATS ===== */}
        <div className="mb-6 grid grid-cols-2 gap-4">
          <StatsCard
            icon={<Flame className="h-5 w-5 text-secondary" />}
            value={profile.streak}
            label="Day Streak"
          />
          <StatsCard
            icon={<Mic className="h-5 w-5 text-secondary" />}
            value={profile.roomsJoined}
            label="Rooms Joined"
          />
        </div>

        {/* ===== ABOUT ===== */}
        <div className="mb-6 rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">About</h3>
          <p className="text-sm text-text-secondary leading-relaxed">
            {profile.bio}
          </p>
        </div>

        {/* ===== LANGUAGES ===== */}
        <div className="mb-6 rounded-2xl border border-border bg-surface overflow-hidden shadow-sm">
          <h3 className="px-4 py-3 text-sm font-semibold text-text-primary border-b border-border/40">
            Languages
          </h3>
          <LanguageItem language={profile.nativeLanguage} type="native" />
          {profile.learningLanguages.map((lang) => (
            <LanguageItem key={lang.code} language={lang} type="learning" />
          ))}
        </div>

        {/* ===== INTERESTS ===== */}
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">
            Interests
          </h3>
          <div className="flex flex-wrap gap-2">
            {profile.interests.map((interest) => (
              <InterestTag key={interest} label={interest} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}