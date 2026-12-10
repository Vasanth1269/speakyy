import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  Lock,
  Plus,
  Search,
  Upload,
  X,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import {
  getMyProfile,
  updateMyProfile,
  uploadAvatar,
  notifyProfileAvatarUpdated,
  type UserProfileResponse,
} from "../services/profile.service";
import { ApiError } from "../services/api";

// ─── Max avatar file size (must match backend: 5 MB) ─────────────────────────
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

const COUNTRIES: CountryOption[] = [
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
  { code: "NL", name: "Netherlands", flag: "🇳🇱" },
  { code: "SE", name: "Sweden", flag: "🇸🇪" },
  { code: "NO", name: "Norway", flag: "🇳🇴" },
  { code: "DK", name: "Denmark", flag: "🇩🇰" },
  { code: "FI", name: "Finland", flag: "🇫🇮" },
  { code: "PL", name: "Poland", flag: "🇵🇱" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩" },
  { code: "PH", name: "Philippines", flag: "🇵🇭" },
  { code: "VN", name: "Vietnam", flag: "🇻🇳" },
  { code: "TH", name: "Thailand", flag: "🇹🇭" },
  { code: "MY", name: "Malaysia", flag: "🇲🇾" },
  { code: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "NZ", name: "New Zealand", flag: "🇳🇿" },
  { code: "IE", name: "Ireland", flag: "🇮🇪" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭" },
  { code: "AT", name: "Austria", flag: "🇦🇹" },
  { code: "BE", name: "Belgium", flag: "🇧🇪" },
  { code: "PT", name: "Portugal", flag: "🇵🇹" },
  { code: "GR", name: "Greece", flag: "🇬🇷" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "AR", name: "Argentina", flag: "🇦🇷" },
  { code: "CO", name: "Colombia", flag: "🇨🇴" },
  { code: "CL", name: "Chile", flag: "🇨🇱" },
  { code: "PE", name: "Peru", flag: "🇵🇪" },
  { code: "PK", name: "Pakistan", flag: "🇵🇰" },
  { code: "BD", name: "Bangladesh", flag: "🇧🇩" },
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
  { code: "ta", name: "Tamil", flag: "🇮🇳" },
  { code: "ru", name: "Russian", flag: "🇷🇺" },
  { code: "tr", name: "Turkish", flag: "🇹🇷" },
  { code: "nl", name: "Dutch", flag: "🇳🇱" },
  { code: "sv", name: "Swedish", flag: "🇸🇪" },
  { code: "pl", name: "Polish", flag: "🇵🇱" },
  { code: "id", name: "Indonesian", flag: "🇮🇩" },
  { code: "vi", name: "Vietnamese", flag: "🇻🇳" },
];

const LEVELS: {
  id: "beginner" | "intermediate" | "advanced";
  icon: string;
  label: string;
  description: string;
}[] = [
  { id: "beginner", icon: "🌱", label: "Beginner", description: "Just starting out" },
  { id: "intermediate", icon: "🌿", label: "Intermediate", description: "Can hold conversations" },
  { id: "advanced", icon: "🚀", label: "Advanced", description: "Fluent & confident" },
];

const SUGGESTED_INTERESTS = [
  "Travel",
  "Movies",
  "Music",
  "Technology",
  "Food",
  "Sports",
  "Gaming",
  "Books",
  "Art",
  "Culture",
  "Coding",
  "Photography",
];

export default function EditProfile() {
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form states
  const [username, setUsername] = useState("");
  const [profileUserId, setProfileUserId] = useState<string | undefined>();
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [bio, setBio] = useState("");
  const [nativeLanguage, setNativeLanguage] = useState("");
  const [learningLanguage, setLearningLanguage] = useState("");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [interests, setInterests] = useState<string[]>([]);
  const [customInterestInput, setCustomInterestInput] = useState("");

  // Country dropdown UI
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const countryDropdownRef = useRef<HTMLDivElement>(null);

  // Save states & feedback
  const [isSaving, setIsSaving] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // ─── Avatar upload state ──────────────────────────────────────────────────
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState<string | undefined>(undefined);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Revoke object URL when preview changes or component unmounts
  useEffect(() => {
    const prevUrl = avatarPreviewUrl;
    return () => {
      if (prevUrl) URL.revokeObjectURL(prevUrl);
    };
  }, [avatarPreviewUrl]);

  // Load existing profile
  const fetchProfile = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data: UserProfileResponse = await getMyProfile();
      setProfileUserId(data.id);
      setUsername(data.username || "");
      setEmail(data.email || "");
      setCountry(data.country || "");
      setBio(data.bio || "");
      setNativeLanguage(data.native_language || "");
      setLearningLanguage(data.learning_language || "");
      if (data.level === "beginner" || data.level === "intermediate" || data.level === "advanced") {
        setLevel(data.level);
      }
      setInterests(Array.isArray(data.interests) ? data.interests : []);
      setCurrentAvatarUrl(data.profile_image ?? undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load profile";
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Close country dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCountryOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ─── Avatar handlers ──────────────────────────────────────────────────────

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset the input so the same file can be re-selected after cancel
    e.target.value = "";
    if (!file) return;

    setAvatarError(null);
    setAvatarSuccess(false);

    // Client-side validation
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError("Only JPEG, PNG, and WebP images are supported.");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setAvatarError(`Image must be smaller than ${MAX_AVATAR_SIZE_BYTES / (1024 * 1024)} MB.`);
      return;
    }

    // Create preview and store selected file
    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreviewUrl(previewUrl);
    setSelectedAvatarFile(file);
  };

  const handleAvatarCancel = () => {
    setSelectedAvatarFile(null);
    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
    }
    setAvatarError(null);
    setAvatarSuccess(false);
  };

  const handleAvatarSave = async () => {
    if (!selectedAvatarFile || isUploadingAvatar) return;

    setIsUploadingAvatar(true);
    setAvatarError(null);
    setAvatarSuccess(false);

    try {
      const result = await uploadAvatar(selectedAvatarFile);
      // Update displayed avatar to the new CDN URL
      setCurrentAvatarUrl(result.profile_image);
      notifyProfileAvatarUpdated(result.profile_image);
      // Revoke preview URL and clear selection
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
        setAvatarPreviewUrl(null);
      }
      setSelectedAvatarFile(null);
      setAvatarSuccess(true);
      // Auto-clear success banner after 3 s
      setTimeout(() => setAvatarSuccess(false), 3000);
    } catch (err) {
      // Keep selected file + preview so user can retry
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Upload failed. Please try again.";
      setAvatarError(msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Displayed avatar: preview while one is selected, otherwise current saved URL
  const displayedAvatarUrl = avatarPreviewUrl ?? currentAvatarUrl;

  // ─── Interests management ─────────────────────────────────────────────────

  const handleAddInterest = (rawInterest: string) => {
    const trimmed = rawInterest.trim();
    if (!trimmed) return;

    if (interests.length >= 10) {
      setFieldErrors((prev) => ({ ...prev, interests: "Maximum 10 interests allowed" }));
      return;
    }

    const isDuplicate = interests.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase(),
    );
    if (isDuplicate) {
      setFieldErrors((prev) => ({
        ...prev,
        interests: "This interest has already been added",
      }));
      return;
    }

    setInterests([...interests, trimmed]);
    setCustomInterestInput("");
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.interests;
      return next;
    });
  };

  const handleRemoveInterest = (indexToRemove: number) => {
    setInterests(interests.filter((_, idx) => idx !== indexToRemove));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.interests;
      return next;
    });
  };

  const handleKeyDownInterest = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddInterest(customInterestInput);
    }
  };

  // ─── Form submission ──────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setSuccessMessage(null);
    const errors: Record<string, string> = {};

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      errors.username = "Username is required";
    } else if (cleanUsername.length < 3) {
      errors.username = "Username must be at least 3 characters long";
    }

    if (bio.length > 250) {
      errors.bio = "Bio cannot exceed 250 characters";
    }

    const urlPattern =
      /(?:https?:\/\/|www\.|[a-zA-Z0-9-]+\.(?:com|org|net|io|co|app|dev|ai|xyz|me)(?:\/[^\s]*)?)/i;
    if (urlPattern.test(bio)) {
      errors.bio = "Bio cannot contain URLs or links";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      await updateMyProfile({
        username: cleanUsername,
        country: country.trim() || undefined,
        bio: bio.trim() ? bio.trim() : null,
        native_language: nativeLanguage.trim() || undefined,
        learning_language: learningLanguage.trim() || undefined,
        level,
        interests,
      });

      setSuccessMessage("Profile updated successfully!");
      setTimeout(() => {
        navigate("/profile");
      }, 700);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.issues && err.issues.length > 0) {
          const mappedErrors: Record<string, string> = {};
          err.issues.forEach((issue) => {
            const field = issue.path[0];
            if (field) mappedErrors[String(field)] = issue.message;
          });
          setFieldErrors(mappedErrors);
        } else if (err.status === 409 || err.message.toLowerCase().includes("username")) {
          setFieldErrors({ username: err.message });
        } else {
          setGeneralError(err.message);
        }
      } else if (err instanceof Error) {
        setGeneralError(err.message);
      } else {
        setGeneralError("An unexpected error occurred while saving your profile.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const filteredCountries = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
      c.code.toLowerCase().includes(countrySearch.toLowerCase()),
  );

  const selectedCountryObj = COUNTRIES.find((c) => c.name === country);

  // ─── Loading / error skeletons ────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto w-full max-w-[760px] px-4 py-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-surface animate-pulse" />
            <div className="h-7 w-40 rounded-md bg-surface animate-pulse" />
          </div>
          <div className="space-y-6">
            <div className="h-32 rounded-2xl border border-border bg-surface p-6 animate-pulse" />
            <div className="h-48 rounded-2xl border border-border bg-surface p-6 animate-pulse" />
            <div className="h-48 rounded-2xl border border-border bg-surface p-6 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto w-full max-w-[760px] px-4 py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mb-2 text-xl font-semibold text-text-primary">
            Unable to load profile
          </h2>
          <p className="mb-6 text-sm text-text-secondary">{loadError}</p>
          <button
            onClick={fetchProfile}
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-text-primary hover:bg-primary-hover transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="mx-auto w-full max-w-[760px] px-4 py-6 md:px-8 md:py-8">

        {/* ===== TOP BAR ===== */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/profile")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
              aria-label="Back to profile"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-xl font-semibold text-text-primary md:text-2xl">
                Edit Profile
              </h1>
              <p className="text-xs text-text-secondary">
                Update your identity, languages, and conversation interests
              </p>
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={isSaving}
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-text-primary shadow-sm shadow-primary/25 transition-all hover:bg-primary-hover disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>Save</span>
              </>
            )}
          </button>
        </div>

        {/* FEEDBACK BANNERS */}
        {generalError && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            <Check className="h-5 w-5 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* ===== 0. PROFILE PICTURE ===== */}
          <div className="rounded-2xl border border-border bg-surface p-5 md:p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-text-muted">
              Profile Picture
            </h2>

            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:gap-6">
              {/* Avatar preview */}
              <div className="relative shrink-0">
                <AvatarWithFlag
                  userId={profileUserId}
                  username={username}
                  avatarUrl={displayedAvatarUrl}
                  size="lg"
                  avatarClassName="h-24 w-24 border-2 border-border text-3xl"
                  showCountryFlag={false}
                />

                {/* Camera overlay — only shown when no preview pending */}
                {!selectedAvatarFile && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-primary text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
                    aria-label="Change profile picture"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Upload actions / feedback */}
              <div className="flex-1 text-center sm:text-left">
                {!selectedAvatarFile ? (
                  <>
                    <p className="text-sm font-medium text-text-primary">
                      {currentAvatarUrl ? "Change your picture" : "Add a profile picture"}
                    </p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      JPEG, PNG, or WebP · Max 5 MB
                    </p>

                    {avatarSuccess && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-success">
                        <Check className="h-3.5 w-3.5" />
                        <span>Profile picture updated!</span>
                      </div>
                    )}

                    {avatarError && (
                      <div className="mt-2 flex items-start gap-1.5 text-xs text-danger">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{avatarError}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingAvatar}
                      className="mt-3 flex items-center gap-2 rounded-full border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-text-secondary transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Choose Image
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-text-primary">
                      Preview
                    </p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {selectedAvatarFile.name} &middot;{" "}
                      {(selectedAvatarFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>

                    {avatarError && (
                      <div className="mt-2 flex items-start gap-1.5 text-xs text-danger">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{avatarError}</span>
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAvatarSave}
                        disabled={isUploadingAvatar}
                        className="flex items-center gap-1.5 rounded-full bg-secondary px-4 py-2 text-xs font-medium text-white shadow-sm transition-colors hover:bg-secondary/90 disabled:opacity-50"
                      >
                        {isUploadingAvatar ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Save Picture</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleAvatarCancel}
                        disabled={isUploadingAvatar}
                        className="flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileSelected}
              aria-label="Select profile picture"
            />
          </div>

          {/* ===== 1. BASIC IDENTITY ===== */}
          <div className="rounded-2xl border border-border bg-surface p-5 md:p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-text-muted">
              Basic Info
            </h2>

            <div className="space-y-4">
              {/* USERNAME */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                  Username
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-text-muted font-medium">
                    @
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (fieldErrors.username) {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.username;
                          return next;
                        });
                      }
                    }}
                    placeholder="your_username"
                    className={`w-full rounded-xl border bg-surface-muted pl-8 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-1 ${
                      fieldErrors.username
                        ? "border-danger focus:ring-danger"
                        : "border-border focus:border-primary focus:ring-primary"
                    }`}
                  />
                </div>
                {fieldErrors.username && (
                  <p className="mt-1 text-xs text-danger">{fieldErrors.username}</p>
                )}
              </div>

              {/* EMAIL (READ-ONLY) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-text-secondary">Email</label>
                  <span className="flex items-center gap-1 text-[11px] text-text-muted">
                    <Lock className="h-3 w-3" /> Read-only
                  </span>
                </div>
                <input
                  type="email"
                  value={email}
                  disabled
                  readOnly
                  className="w-full cursor-not-allowed rounded-xl border border-border/40 bg-surface-muted/60 px-4 py-2.5 text-sm text-text-muted"
                />
              </div>

              {/* COUNTRY SEARCHABLE DROPDOWN */}
              <div ref={countryDropdownRef} className="relative">
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                  Country
                </label>

                <button
                  type="button"
                  onClick={() => setIsCountryOpen(!isCountryOpen)}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm text-text-primary hover:border-border/80 focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {selectedCountryObj ? (
                      <>
                        <span className="text-base">{selectedCountryObj.flag}</span>
                        <span>{selectedCountryObj.name}</span>
                      </>
                    ) : country ? (
                      <span>{country}</span>
                    ) : (
                      <span className="text-text-muted">Select your country...</span>
                    )}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-text-secondary transition-transform ${
                      isCountryOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isCountryOpen && (
                  <div className="absolute z-30 mt-2 w-full rounded-xl border border-border bg-surface p-2 shadow-xl">
                    <div className="relative mb-2">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
                      <input
                        type="text"
                        autoFocus
                        value={countrySearch}
                        onChange={(e) => setCountrySearch(e.target.value)}
                        placeholder="Search country or code..."
                        className="w-full rounded-lg border border-border bg-surface-muted pl-8 pr-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="max-h-52 overflow-y-auto space-y-0.5 pr-1">
                      {filteredCountries.length > 0 ? (
                        filteredCountries.map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setCountry(c.name);
                              setIsCountryOpen(false);
                              setCountrySearch("");
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors ${
                              country === c.name
                                ? "bg-primary/10 text-primary font-medium"
                                : "text-text-primary hover:bg-surface-muted"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span>{c.flag}</span>
                              <span>{c.name}</span>
                            </span>
                            {country === c.name && <Check className="h-3.5 w-3.5 text-primary" />}
                          </button>
                        ))
                      ) : (
                        <p className="py-4 text-center text-xs text-text-muted">
                          No country found
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {fieldErrors.country && (
                  <p className="mt-1 text-xs text-danger">{fieldErrors.country}</p>
                )}
              </div>
            </div>
          </div>

          {/* ===== 2. BIO ===== */}
          <div className="rounded-2xl border border-border bg-surface p-5 md:p-6 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
                About / Bio
              </h2>
              <span
                className={`text-xs ${
                  bio.length > 250 ? "font-semibold text-danger" : "text-text-muted"
                }`}
              >
                {bio.length} / 250
              </span>
            </div>

            <textarea
              rows={4}
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                if (fieldErrors.bio) {
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.bio;
                    return next;
                  });
                }
              }}
              placeholder="Tell other language learners about yourself, what you like to talk about, and what goals you have..."
              className={`w-full rounded-xl border bg-surface-muted p-3.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-1 leading-relaxed ${
                fieldErrors.bio
                  ? "border-danger focus:ring-danger"
                  : "border-border focus:border-primary focus:ring-primary"
              }`}
            />
            {fieldErrors.bio ? (
              <p className="mt-1 text-xs text-danger">{fieldErrors.bio}</p>
            ) : (
              <p className="mt-1 text-xs text-text-muted">
                Plain text and emojis allowed. Links and URLs are not permitted.
              </p>
            )}
          </div>

          {/* ===== 3. LANGUAGES & LEVEL ===== */}
          <div className="rounded-2xl border border-border bg-surface p-5 md:p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-text-muted">
              Languages
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* NATIVE LANGUAGE */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                  Native Language
                </label>
                <select
                  value={nativeLanguage}
                  onChange={(e) => setNativeLanguage(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-muted px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none"
                >
                  <option value="">Select language...</option>
                  {LANGUAGES.map((lang) => (
                    <option key={`native-${lang.code}`} value={lang.name}>
                      {lang.flag} {lang.name}
                    </option>
                  ))}
                  {nativeLanguage && !LANGUAGES.some((l) => l.name === nativeLanguage) && (
                    <option value={nativeLanguage}>{nativeLanguage}</option>
                  )}
                </select>
                {fieldErrors.native_language && (
                  <p className="mt-1 text-xs text-danger">{fieldErrors.native_language}</p>
                )}
              </div>

              {/* LEARNING LANGUAGE */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                  Practicing / Learning Language
                </label>
                <select
                  value={learningLanguage}
                  onChange={(e) => setLearningLanguage(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-muted px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none"
                >
                  <option value="">Select language...</option>
                  {LANGUAGES.map((lang) => (
                    <option key={`learning-${lang.code}`} value={lang.name}>
                      {lang.flag} {lang.name}
                    </option>
                  ))}
                  {learningLanguage && !LANGUAGES.some((l) => l.name === learningLanguage) && (
                    <option value={learningLanguage}>{learningLanguage}</option>
                  )}
                </select>
                {fieldErrors.learning_language && (
                  <p className="mt-1 text-xs text-danger">{fieldErrors.learning_language}</p>
                )}
              </div>
            </div>

            {/* LEVEL SELECTION */}
            <div className="mt-5">
              <label className="mb-2 block text-xs font-medium text-text-secondary">
                Language Proficiency Level
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {LEVELS.map((lvl) => {
                  const isSelected = level === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setLevel(lvl.id)}
                      className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? "border-secondary bg-secondary/10 shadow-sm"
                          : "border-border bg-surface-muted hover:border-border/80"
                      }`}
                    >
                      <span className="text-xl">{lvl.icon}</span>
                      <span
                        className={`mt-1.5 text-sm font-semibold ${
                          isSelected ? "text-secondary" : "text-text-primary"
                        }`}
                      >
                        {lvl.label}
                      </span>
                      <span className="text-xs text-text-muted mt-0.5">
                        {lvl.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ===== 4. INTERESTS ===== */}
          <div className="rounded-2xl border border-border bg-surface p-5 md:p-6 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
                Conversation Interests
              </h2>
              <span className="text-xs text-text-muted">{interests.length} / 10 tags</span>
            </div>
            <p className="mb-3 text-xs text-text-secondary">
              Add topics you enjoy discussing with conversation partners.
            </p>

            {/* TAGS DISPLAY */}
            <div className="mb-4 flex flex-wrap gap-2 min-h-8">
              {interests.length > 0 ? (
                interests.map((interest, index) => (
                  <span
                    key={`${interest}-${index}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-secondary/30 bg-secondary/15 px-3 py-1 text-xs font-medium text-secondary"
                  >
                    <span>{interest}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveInterest(index)}
                      className="rounded-full p-0.5 transition-colors hover:bg-secondary/20 hover:text-white"
                      aria-label={`Remove ${interest}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              ) : (
                <span className="text-xs italic text-text-muted">
                  No interests selected yet. Add some below!
                </span>
              )}
            </div>

            {/* CUSTOM INTEREST INPUT */}
            <div className="flex gap-2">
              <input
                type="text"
                value={customInterestInput}
                onChange={(e) => setCustomInterestInput(e.target.value)}
                onKeyDown={handleKeyDownInterest}
                placeholder="Type a custom topic and press Enter..."
                disabled={interests.length >= 10}
                className="flex-1 rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => handleAddInterest(customInterestInput)}
                disabled={!customInterestInput.trim() || interests.length >= 10}
                className="flex items-center gap-1.5 rounded-xl bg-surface-muted border border-border px-4 py-2 text-xs font-medium text-text-primary hover:border-primary hover:text-primary transition-colors disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {fieldErrors.interests && (
              <p className="mt-1.5 text-xs text-danger">{fieldErrors.interests}</p>
            )}

            {/* QUICK SUGGESTIONS */}
            {interests.length < 10 && (
              <div className="mt-4 border-t border-border/40 pt-3">
                <span className="mb-2 flex items-center gap-1 text-[11px] font-medium text-text-muted">
                  <Sparkles className="h-3 w-3 text-secondary" /> Suggestions:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_INTERESTS.filter(
                    (s) => !interests.some((i) => i.toLowerCase() === s.toLowerCase()),
                  ).map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleAddInterest(suggestion)}
                      className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] text-text-secondary hover:border-secondary hover:text-secondary transition-colors"
                    >
                      + {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ===== BOTTOM ACTION BUTTONS ===== */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate("/profile")}
              disabled={isSaving}
              className="rounded-full border border-border bg-surface px-6 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 rounded-full bg-primary px-7 py-2.5 text-sm font-medium text-text-primary shadow-sm shadow-primary/25 transition-all hover:bg-primary-hover disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
