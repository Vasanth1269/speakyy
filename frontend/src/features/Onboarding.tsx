// frontend/src/pages/Onboarding.tsx
"use client";

import { onboardingSchema, type OnboardingInput } from "@speake/contracts";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { submitOnboarding } from "../services/onboarding.service";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import { resolveCountry } from "../lib/country";
import { getConnectionSuggestions, type ConnectionSuggestion } from "../services/connections.service";
import { getMyProfile } from "../services/profile.service";
import { sendFriendRequest, type RelationshipStatus } from "../services/friend.service";
import { useAuth } from "./AuthContext";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Camera,
  Users,
  MessageCircle,
  Plane,
  Music,
  Tv,
  Utensils,
  Dumbbell,
  Globe2,
  Smartphone,
  Palette,
  Book,
  Gamepad2,
  Heart,
  UserPlus,
  UserCheck,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

// DATA
const COUNTRIES = [
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "KR", name: "South Korea", flag: "🇰🇷" },
  { code: "CN", name: "China", flag: "🇨🇳" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "ES", name: "Spain", flag: "🇪🇸" },
  { code: "IT", name: "Italy", flag: "🇮🇹" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "MX", name: "Mexico", flag: "🇲🇽" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦" },
  { code: "NG", name: "Nigeria", flag: "🇳🇬" },
  { code: "EG", name: "Egypt", flag: "🇪🇬" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦" },
  { code: "TR", name: "Turkey", flag: "🇹🇷" },
  { code: "RU", name: "Russia", flag: "🇷🇺" },
];

const LANGUAGES = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "es", name: "Spanish", flag: "🇪🇸" },
  { code: "fr", name: "French", flag: "🇫🇷" },
  { code: "de", name: "German", flag: "🇩🇪" },
  { code: "it", name: "Italian", flag: "🇮🇹" },
  { code: "pt", name: "Portuguese", flag: "🇵🇹" },
  { code: "ja", name: "Japanese", flag: "🇯🇵" },
  { code: "ko", name: "Korean", flag: "🇰🇷" },
  { code: "zh", name: "Chinese", flag: "🇨🇳" },
  { code: "ar", name: "Arabic", flag: "🇸🇦" },
  { code: "hi", name: "Hindi", flag: "🇮🇳" },
  { code: "ru", name: "Russian", flag: "🇷🇺" },
];

const LEVELS = [
  { id: "beginner", icon: "🌱", label: "Beginner", description: "I'm just starting to learn" },
  { id: "intermediate", icon: "🌿", label: "Intermediate", description: "I can have basic conversations" },
  { id: "advanced", icon: "🚀", label: "Advanced", description: "I can discuss most topics" },
];

const INTERESTS = [
  { id: "travel", label: "Travel", icon: Plane },
  { id: "movies", label: "Movies & TV", icon: Tv },
  { id: "music", label: "Music", icon: Music },
  { id: "technology", label: "Technology", icon: Smartphone },
  { id: "food", label: "Food", icon: Utensils },
  { id: "sports", label: "Sports", icon: Dumbbell },
  { id: "conversation", label: "Daily Conversation", icon: MessageCircle },
  { id: "culture", label: "Culture", icon: Globe2 },
  { id: "art", label: "Art", icon: Palette },
  { id: "books", label: "Books", icon: Book },
  { id: "gaming", label: "Gaming", icon: Gamepad2 },
  { id: "fashion", label: "Fashion", icon: Heart },
];

// ============================================================
// SHARED PRIMITIVES — matches the reference style
// ============================================================
const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest mb-2 font-semibold text-primary">
    <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
    {children}
  </div>
);

const PillOption = ({
  selected,
  onClick,
  children,
  className = "",
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
      selected
        ? "border-primary bg-primary/10 text-text-primary font-medium"
        : "border-border bg-surface-muted text-text-secondary hover:border-text-muted"
    } ${className}`}
  >
    {children}
  </button>
);

interface StepProps {
  data: any;
  setData: React.Dispatch<React.SetStateAction<any>>;
}

const Step1Profile = ({
  data,
  setData,
  userId,
  username,
}: StepProps & { userId?: string; username?: string }) => {
  const [isUploading, setIsUploading] = useState(false);

  const handleImageUpload = () => {
    setIsUploading(true);
    setTimeout(() => {
      setData({ ...data, profileImage: "https://i.pravatar.cc/150?img=10" });
      setIsUploading(false);
    }, 900);
  };

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Step one</Eyebrow>
        <h2 className="text-2xl font-bold text-text-primary">
          Tell us about yourself
        </h2>
        <p className="text-sm mt-1 text-text-secondary">
          This helps us find the right conversation partners for you.
        </p>
      </div>

      <div className="flex flex-col items-center">
        <div className="relative">
          <AvatarWithFlag
            userId={userId}
            username={username}
            avatarUrl={data.profileImage}
            size="lg"
            avatarClassName="h-24 w-24 border-2 border-border text-3xl"
            showCountryFlag={false}
          />
          <button
            type="button"
            onClick={handleImageUpload}
            disabled={isUploading}
            className="absolute -bottom-1 -right-1 p-2 rounded-full text-text-primary bg-primary hover:bg-primary-hover transition-transform hover:scale-110 disabled:opacity-50 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-xs mt-2 text-text-muted">
          {isUploading ? "Uploading…" : "Add a photo (optional)"}
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2 text-text-primary">
          Where are you from?
        </label>
        <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
          {COUNTRIES.map((country) => (
            <PillOption
              key={country.code}
              selected={data.country === country.name}
              onClick={() => setData({ ...data, country: country.name })}
            >
              <span className="text-base">{country.flag}</span>
              <span className="text-sm text-text-primary">{country.name}</span>
            </PillOption>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2 text-text-primary">
          What's your native language?
        </label>
        <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
          {LANGUAGES.map((lang) => (
            <PillOption
              key={lang.code}
              selected={data.nativeLanguage === lang.name}
              onClick={() => setData({ ...data, nativeLanguage: lang.name })}
            >
              <span className="text-base">{lang.flag}</span>
              <span className="text-sm text-text-primary">{lang.name}</span>
            </PillOption>
          ))}
        </div>
      </div>
    </div>
  );
};

const Step2Learning = ({ data, setData }: StepProps) => {
  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Step two</Eyebrow>
        <h2 className="text-2xl font-bold text-text-primary">
          What do you want to practice?
        </h2>
        <p className="text-sm mt-1 text-text-secondary">
          We'll connect you with people who speak this language.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium mb-3 text-text-primary">
          Learning language
        </label>
        <div className="grid grid-cols-2 gap-3">
          {LANGUAGES.slice(0, 6).map((lang) => {
            const selected = data.learningLanguage === lang.name;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setData({ ...data, learningLanguage: lang.name })}
                className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${
                  selected
                    ? "border-primary bg-primary/10 text-text-primary"
                    : "border-border bg-surface-muted text-text-secondary hover:border-text-muted"
                }`}
              >
                <span className="text-xl">{lang.flag}</span>
                <span className="font-medium text-sm text-text-primary">
                  {lang.name}
                </span>
                {selected && <Check className="w-4 h-4 ml-auto text-primary" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-3 text-text-primary">
          Your current level
        </label>
        <div className="space-y-3">
          {LEVELS.map((level) => {
            const selected = data.level === level.id;
            return (
              <button
                key={level.id}
                type="button"
                onClick={() => setData({ ...data, level: level.id })}
                className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer ${
                  selected
                    ? "border-primary bg-primary/10 text-text-primary"
                    : "border-border bg-surface-muted text-text-secondary hover:border-text-muted"
                }`}
              >
                <span className="text-2xl">{level.icon}</span>
                <div className="flex-1 text-left">
                  <div className="font-medium text-sm text-text-primary">
                    {level.label}
                  </div>
                  <div className="text-xs text-text-secondary">
                    {level.description}
                  </div>
                </div>
                {selected && <Check className="w-5 h-5 text-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const Step3Interests = ({ data, setData }: StepProps) => {
  const toggleInterest = (id: string) => {
    setData({
      ...data,
      interests: data.interests.includes(id)
        ? data.interests.filter((i: string) => i !== id)
        : [...data.interests, id],
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Step three</Eyebrow>
        <h2 className="text-2xl font-bold text-text-primary">
          What do you enjoy talking about?
        </h2>
        <p className="text-sm mt-1 text-text-secondary">
          Pick a few topics for your conversations.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {INTERESTS.map((interest) => {
          const Icon = interest.icon;
          const selected = data.interests.includes(interest.id);
          return (
            <button
              key={interest.id}
              type="button"
              onClick={() => toggleInterest(interest.id)}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                selected
                  ? "border-primary bg-primary/10 text-text-primary"
                  : "border-border bg-surface-muted text-text-secondary hover:border-text-muted"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  selected ? "text-primary" : "text-text-muted"
                }`}
              />
              <span className="text-sm font-medium text-text-primary">
                {interest.label}
              </span>
              {selected && <Check className="w-4 h-4 ml-auto text-primary" />}
            </button>
          );
        })}
      </div>

      {data.interests.length > 0 && (
        <p className="text-center text-xs uppercase tracking-wide text-text-muted font-medium">
          {data.interests.length} selected
        </p>
      )}
    </div>
  );
};

const Step4Ready = ({
  data,
  onStart,
  isSubmitting,
}: {
  data: any;
  onStart: () => void;
  isSubmitting: boolean;
}) => {
  return (
    <div className="text-center space-y-6 py-2">
      <div className="flex justify-center">
        <div className="w-12 h-12 rounded-full bg-secondary/20 flex items-center justify-center text-secondary">
          <Check className="w-6 h-6" />
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold leading-tight text-text-primary">
          You're ready to start speaking
        </h2>
        <p className="text-sm mt-2 max-w-sm mx-auto text-text-secondary">
          Your profile is set. Let's find{" "}
          {data.learningLanguage || "language"} partners who match your goals.
        </p>
      </div>

      <div className="flex flex-col gap-3 pt-2">
        <button
          type="button"
          onClick={onStart}
          disabled={isSubmitting}
          className="bg-primary hover:bg-primary-hover text-text-primary px-8 py-3.5 rounded-xl font-semibold transition-all hover:scale-[1.02] flex items-center justify-center gap-2 mx-auto cursor-pointer shadow-lg shadow-primary/20 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? "Saving..." : "Find language partners"}
          {!isSubmitting && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

const SuggestedFriends = ({
  onComplete,
  onSkip,
  isSubmitting,
}: {
  onComplete: () => void;
  onSkip: () => void;
  isSubmitting: boolean;
}) => {
  const navigate = useNavigate();
  const [suggestions, setSuggestions] = useState<ConnectionSuggestion[]>([]);
  const [relationshipStatuses, setRelationshipStatuses] = useState<
    Record<string, RelationshipStatus>
  >({});
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);
  const [sendingRequestTo, setSendingRequestTo] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const fetchSuggestions = useCallback(
    () => getConnectionSuggestions({ limit: 4 }),
    [],
  );

  useEffect(() => {
    let isMounted = true;
    fetchSuggestions()
      .then((results) => {
        if (isMounted) setSuggestions(results);
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setSuggestionsError(
            error instanceof Error
              ? error.message
              : "Failed to load suggestions",
          );
        }
      })
      .finally(() => {
        if (isMounted) setLoadingSuggestions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [fetchSuggestions]);

  const retrySuggestions = () => {
    setLoadingSuggestions(true);
    setSuggestionsError(null);
    fetchSuggestions()
      .then(setSuggestions)
      .catch((error: unknown) => {
        setSuggestionsError(
          error instanceof Error ? error.message : "Failed to load suggestions",
        );
      })
      .finally(() => setLoadingSuggestions(false));
  };

  const handleFriendRequest = async (userId: string) => {
    if (sendingRequestTo === userId) return;
    setSendingRequestTo(userId);
    setRequestError(null);
    try {
      const result = await sendFriendRequest(userId);
      setRelationshipStatuses((current) => ({
        ...current,
        [userId]: result.status,
      }));
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "Failed to send friend request",
      );
    } finally {
      setSendingRequestTo(null);
    }
  };

  return (
    <div className="py-2">
      <div className="text-center mb-7">
        <Eyebrow>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> Meet people
          </span>
        </Eyebrow>
        <h2 className="text-2xl font-bold text-text-primary">
          Your first language partners
        </h2>
        <p className="text-sm mt-1 max-w-sm mx-auto text-text-secondary">
          People learning similar languages who share some of your interests.
        </p>
      </div>

      {requestError && (
        <p className="mb-4 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
          {requestError}
        </p>
      )}

      {loadingSuggestions ? (
        <div className="space-y-4" aria-label="Loading suggested people">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-border bg-surface-muted"
            />
          ))}
        </div>
      ) : suggestionsError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{suggestionsError}</span>
          </div>
          <button
            type="button"
            onClick={retrySuggestions}
            className="mt-3 inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-text-primary"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : suggestions.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface-muted px-4 py-6 text-center text-sm text-text-secondary">
          No suggested language partners are available right now.
        </p>
      ) : (
        <div className="space-y-4">
          {suggestions.map((friend) => {
            const country = resolveCountry(friend.country);
            const status = relationshipStatuses[friend.id] ?? "none";
            const isSending = sendingRequestTo === friend.id;
            const isRequestSent = status !== "none";

            return (
              <div
                key={friend.id}
                className="rounded-2xl border border-border bg-surface-muted p-4 transition-all"
              >
                <div className="flex items-start gap-4">
                  <AvatarWithFlag
                    userId={friend.id}
                    username={friend.username}
                    avatarUrl={friend.profileImage}
                    countryCode={country.code}
                    countryFlagUrl={country.flagUrl}
                    size="lg"
                    showCountryFlag={country.known}
                  />

                  <div className="min-w-0 flex-1">
                    <div>
                      <h3 className="text-sm font-semibold text-text-primary">
                        {friend.username}
                      </h3>
                      {friend.country && (
                        <p className="text-xs text-text-muted">{friend.country}</p>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {friend.learningLanguage && (
                        <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-text-secondary">
                          Learning {friend.learningLanguage}
                        </span>
                      )}
                      {friend.level && (
                        <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs capitalize text-text-secondary">
                          {friend.level}
                        </span>
                      )}
                      {friend.interests.slice(0, 3).map((interest) => (
                        <span
                          key={interest}
                          className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-text-secondary"
                        >
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex gap-2 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => void handleFriendRequest(friend.id)}
                    disabled={isSubmitting || isSending || isRequestSent}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                      isRequestSent
                        ? "bg-secondary/10 text-secondary border border-secondary/30"
                        : "bg-primary hover:bg-primary-hover text-text-primary shadow-md shadow-primary/20"
                    }`}
                  >
                    {isSending ? (
                      "Sending..."
                    ) : status === "friends" ? (
                      <>
                        <UserCheck className="h-4 w-4" /> Friends
                      </>
                    ) : status === "request_received" ? (
                      "Request received"
                    ) : status === "request_sent" ? (
                      <>
                        <UserCheck className="h-4 w-4" /> Request sent
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" /> Add friend
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/messages/${friend.id}`)}
                    className="rounded-xl border border-border px-4 py-2 text-text-secondary transition-colors hover:border-text-muted hover:text-text-primary"
                    aria-label={`Message ${friend.username}`}
                  >
                    <MessageCircle className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-3 mt-8 pt-5 border-t border-border">
        <button
          type="button"
          onClick={onComplete}
          disabled={isSubmitting}
          className="w-full bg-primary hover:bg-primary-hover text-text-primary py-3 rounded-xl font-semibold transition-all cursor-pointer shadow-lg shadow-primary/20 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? "Saving profile..." : "Go to home"}
        </button>
        <button
          type="button"
          onClick={onSkip}
          disabled={isSubmitting}
          className="w-full text-sm text-text-muted hover:text-text-secondary transition-colors py-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : "Skip for now"}
        </button>
      </div>
    </div>
  );
};

const Stepper = ({ step, labels }: { step: number; labels: string[] }) => (
  <div className="flex items-start justify-between mb-7 px-0.5">
    {labels.map((label: string, i: number) => {
      const idx = i + 1;
      const isActive = idx === step;
      const isDone = idx < step;
      return (
        <div key={label} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center gap-1.5" style={{ minWidth: 44 }}>
            <div
              className={`relative flex items-center justify-center w-7 h-7 rounded-full transition-all ${
                isDone || isActive
                  ? "bg-primary text-text-primary"
                  : "bg-surface-muted border border-border text-text-muted"
              }`}
            >
              {isDone ? (
                <Check className="w-3.5 h-3.5 text-text-primary" />
              ) : (
                <span className="text-[11px] font-semibold">{idx}</span>
              )}
            </div>
            <span
              className={`text-[10px] uppercase tracking-wide text-center leading-tight ${
                isActive ? "text-primary font-semibold" : "text-text-muted font-normal"
              }`}
            >
              {label}
            </span>
          </div>
          {idx < labels.length && (
            <div
              className={`flex-1 h-0.5 mx-1 mt-3.5 ${
                isDone ? "bg-primary" : "bg-border"
              }`}
            />
          )}
        </div>
      );
    })}
  </div>
);

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [step, setStep] = useState(1);
  const [showFriends, setShowFriends] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [onboardingSaved, setOnboardingSaved] = useState(false);
  const [avatarIdentity, setAvatarIdentity] = useState<{
    id: string;
    username: string;
  } | null>(null);
  const [data, setData] = useState({
    profileImage: null as string | null,
    country: "",
    nativeLanguage: "",
    learningLanguage: "",
    level: "beginner",
    interests: [] as string[],
  });

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((profile) => {
        if (active) {
          setAvatarIdentity({ id: profile.id, username: profile.username });
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to load onboarding avatar identity:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalSteps = 4;
  const stepLabels = ["Profile", "Language", "Interests", "Ready"];

  const buildOnboardingPayload = (): OnboardingInput => {
    const level =
      data.level === "beginner" || data.level === "intermediate" || data.level === "advanced"
        ? data.level
        : "beginner";

    const payload: OnboardingInput = {
      profile_image: data.profileImage ?? null,
      country: data.country.trim(),
      native_language: data.nativeLanguage.trim(),
      learning_language: data.learningLanguage.trim(),
      level,
      interests: data.interests,
    };

    const result = onboardingSchema.safeParse(payload);

    if (!result.success) {
      throw new Error(
        result.error.issues[0]?.message ?? "Please complete all required onboarding fields.",
      );
    }

    return result.data;
  };

  const saveOnboarding = async (shouldNavigateHome = false) => {
    if (onboardingSaved && shouldNavigateHome) {
      navigate("/home");
      return true;
    }

    setSubmissionError(null);
    setIsSubmitting(true);

    try {
      const payload = buildOnboardingPayload();
      await submitOnboarding(payload);
      await refreshProfile();
      setOnboardingSaved(true);

      if (shouldNavigateHome) {
        navigate("/home");
      }

      return true;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to save your onboarding details. Please try again.";
      setSubmissionError(message);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => step < totalSteps && setStep(step + 1);
  const handleBack = () => step > 1 && setStep(step - 1);

  const handleStart = async () => {
    const didSave = await saveOnboarding();

    if (didSave) {
      setShowFriends(true);
    }
  };

  const handleComplete = async () => {
    await saveOnboarding(true);
  };
  const handleSkip = async () => {
    await saveOnboarding(true);
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return Boolean(data.country && data.nativeLanguage);
      case 2:
        return Boolean(data.learningLanguage && data.level);
      case 3:
        return data.interests.length > 0;
      default:
        return true;
    }
  };

  if (showFriends) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-background text-text-primary">
        <div className="w-full max-w-md">
          <SuggestedFriends
            onComplete={handleComplete}
            onSkip={handleSkip}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>
    );
  }

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <Step1Profile
            data={data}
            setData={setData}
            userId={avatarIdentity?.id}
            username={avatarIdentity?.username}
          />
        );
      case 2:
        return <Step2Learning data={data} setData={setData} />;
      case 3:
        return <Step3Interests data={data} setData={setData} />;
      case 4:
        return <Step4Ready data={data} onStart={handleStart} isSubmitting={isSubmitting} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-background text-text-primary">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-text-primary">
            Let's get to know you
          </h1>
          <p className="text-sm mt-1 text-text-secondary">
            A few quick questions help us find better language partners for you.
          </p>
        </div>

        <Stepper step={step} labels={stepLabels} />

        <div className="rounded-2xl p-6 bg-surface border border-border shadow-xl">
          {renderStep()}

          {submissionError && (
            <p className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
              {submissionError}
            </p>
          )}

          {step < 4 && (
            <div className="flex items-center justify-between mt-8 pt-4 border-t border-border">
              <button
                type="button"
                onClick={handleBack}
                disabled={step === 1}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1 ${
                  step > 1
                    ? "text-text-primary hover:bg-surface-muted cursor-pointer"
                    : "text-text-muted cursor-not-allowed"
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={!canProceed()}
                className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-1 ${
                  canProceed()
                    ? "bg-primary hover:bg-primary-hover text-text-primary cursor-pointer shadow-md shadow-primary/20"
                    : "bg-surface-muted text-text-muted border border-border cursor-not-allowed"
                }`}
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}