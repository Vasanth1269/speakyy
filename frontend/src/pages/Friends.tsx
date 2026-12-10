"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, RefreshCw, Trash2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import {
  getFriends,
  removeFriend,
  type FriendProfile,
} from "../services/friend.service";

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
  korea: "kr",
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
};

function resolveCountry(country: string | null): {
  code: string;
  flagUrl: string;
} {
  if (!country || !country.trim()) {
    return { code: "UN", flagUrl: "https://flagcdn.com/w40/un.png" };
  }
  const trimmed = country.trim();
  if (trimmed.length === 2) {
    const code = trimmed.toLowerCase();
    return {
      code: code.toUpperCase(),
      flagUrl: `https://flagcdn.com/w40/${code}.png`,
    };
  }
  const code = COUNTRY_CODE_MAP[trimmed.toLowerCase()] ?? "un";
  return {
    code: code.toUpperCase(),
    flagUrl: `https://flagcdn.com/w40/${code}.png`,
  };
}

interface FriendListItemProps {
  friend: FriendProfile;
  isRemoving: boolean;
  onRemove: (friendId: string) => void;
}

function FriendListItem({
  friend,
  isRemoving,
  onRemove,
}: FriendListItemProps) {
  const country = resolveCountry(friend.country);

  return (
    <div className="flex items-start gap-4 border-b border-border px-4 py-4 md:px-6 md:py-5">
      <Link
        to={`/profile/${friend.id}`}
        className="shrink-0"
        aria-label={`View ${friend.username}'s profile`}
      >
        <AvatarWithFlag
          userId={friend.id}
          username={friend.username}
          avatarUrl={friend.profile_image ?? undefined}
          countryCode={country.code}
          countryFlagUrl={country.flagUrl}
          size="lg"
          showCountryFlag={Boolean(friend.country)}
        />
      </Link>

      <Link
        to={`/profile/${friend.id}`}
        className="min-w-0 flex-1"
      >
        <p className="text-base font-semibold text-text-primary hover:text-primary">
          {friend.username}
        </p>
        {friend.country && (
          <p className="mt-0.5 text-xs text-text-muted">{friend.country}</p>
        )}
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {friend.native_language && (
            <span className="rounded-full bg-secondary/15 px-2.5 py-1 text-secondary">
              Native: {friend.native_language}
            </span>
          )}
          {friend.learning_language && (
            <span className="rounded-full bg-surface-muted px-2.5 py-1 text-text-secondary">
              Learning: {friend.learning_language}
            </span>
          )}
        </div>
      </Link>

      <button
        type="button"
        disabled={isRemoving}
        onClick={() => onRemove(friend.id)}
        className="flex shrink-0 items-center gap-1.5 rounded-md border border-danger/40 px-3 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:text-text-muted"
      >
        <Trash2 className="h-3.5 w-3.5" />
        {isRemoving ? "Removing…" : "Remove"}
      </button>
    </div>
  );
}

export default function FriendsPage() {
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingFriendIds, setRemovingFriendIds] = useState<Set<string>>(new Set());

  const loadFriends = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setFriends(await getFriends());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load friends");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadFriends();
  }, []);

  const handleRemove = async (friendId: string) => {
    if (removingFriendIds.has(friendId)) return;

    setRemovingFriendIds((previous) => new Set(previous).add(friendId));
    setError(null);
    try {
      await removeFriend(friendId);
      setFriends((previous) =>
        previous.filter((friend) => friend.id !== friendId),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove friend");
    } finally {
      setRemovingFriendIds((previous) => {
        const next = new Set(previous);
        next.delete(friendId);
        return next;
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[800px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex items-center gap-3">
          <Link
            to="/profile"
            className="rounded-md p-2 text-text-secondary transition-colors hover:bg-primary/10 hover:text-primary"
            aria-label="Back to My Profile"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-bold text-text-primary sm:text-3xl">
            Friends
          </h1>
          {!isLoading && friends.length > 0 && (
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-text-secondary">
              {friends.length}
            </span>
          )}
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => void loadFriends()}
              className="inline-flex items-center gap-1.5 text-text-primary hover:text-primary-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="divide-y divide-border">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="flex items-start gap-4 px-4 py-4 md:px-6 md:py-5 animate-pulse"
              >
                <div className="h-14 w-14 shrink-0 rounded-full bg-surface-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 rounded bg-surface-muted" />
                  <div className="h-3 w-24 rounded bg-surface-muted" />
                  <div className="h-5 w-48 rounded bg-surface-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : friends.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 rounded-full bg-secondary/10 p-4">
              <UserRound className="h-8 w-8 text-secondary" />
            </div>
            <p className="text-base font-semibold text-text-primary">
              No friends yet
            </p>
            <p className="mt-1 text-sm text-text-muted">
              Accepted friend requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {friends.map((friend) => (
              <FriendListItem
                key={friend.id}
                friend={friend}
                isRemoving={removingFriendIds.has(friend.id)}
                onRemove={handleRemove}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
