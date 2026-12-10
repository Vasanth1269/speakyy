"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface AvatarWithFlagProps {
  userId?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  countryCode?: string;
  countryFlagUrl?: string;
  isOnline?: boolean;
  size?: "sm" | "md" | "lg";
  showCountryFlag?: boolean;
  flagPosition?: "bottom-left" | "bottom-right";
  className?: string;
  avatarClassName?: string;
  flagClassName?: string;
}

const FALLBACK_COLORS = [
  "var(--avatar-fallback-1)",
  "var(--avatar-fallback-2)",
  "var(--avatar-fallback-3)",
  "var(--avatar-fallback-4)",
  "var(--avatar-fallback-5)",
  "var(--avatar-fallback-6)",
  "var(--avatar-fallback-7)",
  "var(--avatar-fallback-8)",
] as const;

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-[10px]",
  md: "h-11 w-11 text-xs",
  lg: "h-14 w-14 text-sm",
} as const;

const FLAG_SIZE_CLASSES = {
  sm: "h-3.5 w-3.5",
  md: "h-4.5 w-4.5",
  lg: "h-5.5 w-5.5",
} as const;

const ONLINE_SIZE_CLASSES = {
  sm: "h-2.5 w-2.5",
  md: "h-3 w-3",
  lg: "h-3.5 w-3.5",
} as const;

function getFallbackColor(userId?: string | null, username?: string | null) {
  const key = (userId?.trim() || username?.trim() || "?").toLowerCase();
  let hash = 0;

  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) | 0;
  }

  return FALLBACK_COLORS[(hash >>> 0) % FALLBACK_COLORS.length];
}

export default function AvatarWithFlag({
  userId,
  username,
  avatarUrl,
  countryCode,
  countryFlagUrl,
  isOnline = false,
  size = "md",
  showCountryFlag = true,
  flagPosition = "bottom-right",
  className,
  avatarClassName,
  flagClassName,
}: AvatarWithFlagProps) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [failedCountryFlagUrl, setFailedCountryFlagUrl] = useState<string | null>(
    null,
  );
  const initial = Array.from(username?.trim() ?? "")[0]?.toUpperCase() || "?";
  const showAvatarImage = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl;
  const showCountryFlagImage =
    Boolean(countryFlagUrl) && failedCountryFlagUrl !== countryFlagUrl;
  const fallbackColor = getFallbackColor(userId, username);
  const flagPositionClass =
    flagPosition === "bottom-left"
      ? "bottom-1 left-1"
      : "-bottom-0.5 right-0.5";

  return (
    <div className={cn("relative inline-block shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full font-semibold text-text-primary",
          avatarClassName ??
            cn(SIZE_CLASSES[size], "border-2 border-avatar-ring"),
        )}
        style={{ backgroundColor: fallbackColor }}
      >
        {showAvatarImage ? (
          <img
            src={avatarUrl ?? ""}
            alt={username ?? "User profile image"}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={() => setFailedAvatarUrl(avatarUrl ?? null)}
          />
        ) : (
          initial
        )}
      </div>

      {isOnline && (
        <span
          aria-label="Online"
          className={cn(
            "absolute -bottom-0.5 -right-0.5 z-10 rounded-full border-2 border-background bg-success",
            ONLINE_SIZE_CLASSES[size],
          )}
        />
      )}

      {showCountryFlag && countryFlagUrl && showCountryFlagImage && (
        <span
          className={cn(
            "absolute overflow-hidden rounded-full border-2 border-avatar-ring bg-surface shadow-sm",
            flagPositionClass,
            flagClassName ?? FLAG_SIZE_CLASSES[size],
          )}
        >
          <img
            src={countryFlagUrl}
            alt={countryCode ?? ""}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={() => setFailedCountryFlagUrl(countryFlagUrl)}
          />
        </span>
      )}
    </div>
  );
}
