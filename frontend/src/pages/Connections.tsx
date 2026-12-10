// frontend/src/pages/student/Connections.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, UserPlus, MessageCircle, AlertCircle, RefreshCw, Send } from "lucide-react";
import AvatarWithFlag from "@/components/share/AvatarWithFlag";
import { Link, useNavigate } from "react-router-dom";
import {
  getConnectionSuggestions,
  sayHiApi,
  type ConnectionSuggestion,
} from "../services/connections.service";
import { usePresenceStatusMap, type PresenceStatus } from "../services/presence";
import {
  getRelationshipStatus,
  sendFriendRequest,
  type RelationshipStatus,
} from "../services/friend.service";


const PRIMARY_FILTERS = ["All", "Nearby", "Serious Learners", "City", "Gender"];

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
  chile: "cl",
};

function resolveCountry(country: string | null | undefined): {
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
  const mappedCode = COUNTRY_CODE_MAP[trimmed.toLowerCase()] || "un";
  return {
    code: mappedCode.toUpperCase(),
    flagUrl: `https://flagcdn.com/w40/${mappedCode}.png`,
  };
}

interface ConnectionListItemProps {
  user: ConnectionSuggestion;
  presenceStatus: PresenceStatus;
  isSendingSayHi: boolean;
  relationshipStatus: RelationshipStatus;
  isSendingFriendRequest: boolean;
  onFriendRequest: (userId: string) => void;
  onSayHi: (userId: string) => void;
  onChat: (conversationId: string) => void;
}

function ConnectionListItem({
  user,
  presenceStatus,
  isSendingSayHi,
  relationshipStatus,
  isSendingFriendRequest,
  onFriendRequest,
  onSayHi,
  onChat,
}: ConnectionListItemProps) {
  const countryInfo = resolveCountry(user.country);

  const getActionButton = () => {
    const relationshipButton =
      relationshipStatus === "friends" ? (
        <button
          disabled
          className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-muted cursor-not-allowed"
        >
          Friends
        </button>
      ) : relationshipStatus === "request_sent" ? (
        <button
          disabled
          className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-muted cursor-not-allowed"
        >
          Request Sent
        </button>
      ) : relationshipStatus === "request_received" ? (
        <button
          disabled
          className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-muted cursor-not-allowed"
        >
          Request Received
        </button>
      ) : (
        <button
          disabled={isSendingFriendRequest}
          onClick={(e) => {
            e.preventDefault();
            onFriendRequest(user.id);
          }}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            isSendingFriendRequest
              ? "bg-surface-muted text-text-muted cursor-not-allowed"
              : "border border-border bg-surface text-text-primary hover:border-primary hover:text-primary"
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          {isSendingFriendRequest ? "Sending…" : "Add Friend"}
        </button>
      );

    const sayHiButton =
      user.hasSentSayHi && user.conversationId ? (
        <button
          onClick={(e) => {
            e.preventDefault();
            onChat(user.conversationId!);
          }}
          className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-primary/10 hover:border-primary hover:text-primary"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Chat
        </button>
      ) : (
        <button
          disabled={isSendingSayHi}
          onClick={(e) => {
            e.preventDefault();
            onSayHi(user.id);
          }}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors shadow-sm ${isSendingSayHi
              ? "bg-surface-muted text-text-muted cursor-not-allowed"
              : "bg-primary text-text-primary hover:bg-primary-hover shadow-primary/20"
            }`}
        >
          <Send className="h-3.5 w-3.5" />
          {isSendingSayHi ? "Sending…" : "Say Hi"}
        </button>
      );

    return (
      <div className="flex items-center gap-2">
        {relationshipButton}
        {sayHiButton}
      </div>
    );
  };

  return (
    <Link to={`/profile/${user.id}`}>
      <div className="flex items-start gap-4 border-b border-border px-4 py-4 transition-colors hover:bg-primary/5 md:px-6 md:py-5">
        <div className="shrink-0">
          <AvatarWithFlag
            userId={user.id}
            username={user.username}
            avatarUrl={user.profileImage ?? undefined}
            countryCode={countryInfo.code}
            countryFlagUrl={countryInfo.flagUrl}
            isOnline={presenceStatus === "online"}
            size="lg"
            showCountryFlag={Boolean(user.country)}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-base font-semibold text-text-primary md:text-lg">{user.username}</p>
              <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                <span className="text-xs text-text-secondary">
                  {user.nativeLanguage ?? "—"} ⇄ {user.learningLanguage ?? "—"}
                </span>
                <span
                  aria-label={presenceStatus === "online" ? "Online" : "Offline"}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2 py-0.5"
                >
                  <span className="text-[10px] font-medium text-text-secondary">
                    {presenceStatus === "online" ? "Online" : "Offline"}
                  </span>
                </span>
                {user.country && (
                  <span className="text-xs text-text-muted">
                    • {user.country}
                  </span>
                )}
              </div>
            </div>
            <div className="hidden sm:block">{getActionButton()}</div>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {user.level && (
              <span className="rounded-full bg-secondary/15 px-2.5 py-0.5 text-[10px] font-medium text-secondary">
                {user.level}
              </span>
            )}
            {user.interests.map((interest) => (
              <span
                key={interest}
                className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-medium text-text-secondary"
              >
                {interest}
              </span>
            ))}
          </div>

          <div className="mt-3 sm:hidden">{getActionButton()}</div>
        </div>
      </div>
    </Link>
  );
}

function ConnectionListItemSkeleton() {
  return (
    <div className="flex items-start gap-4 border-b border-border px-4 py-4 md:px-6 md:py-5 animate-pulse">
      <div className="h-14 w-14 rounded-full bg-surface-muted shrink-0" />
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex justify-between items-center">
          <div className="space-y-1.5">
            <div className="h-4 w-32 rounded bg-surface-muted" />
            <div className="h-3 w-24 rounded bg-surface-muted" />
          </div>
          <div className="h-7 w-20 rounded bg-surface-muted hidden sm:block" />
        </div>
        <div className="flex gap-1.5 mt-2">
          <div className="h-4 w-16 rounded-full bg-surface-muted" />
          <div className="h-4 w-20 rounded-full bg-surface-muted" />
          <div className="h-4 w-14 rounded-full bg-surface-muted" />
        </div>
      </div>
    </div>
  );
}

export default function ConnectionsPage() {
  const [suggestions, setSuggestions] = useState<ConnectionSuggestion[]>([]);
  const [sendingSayHiTo, setSendingSayHiTo] = useState<string | null>(null);
  const [relationshipStatuses, setRelationshipStatuses] = useState<
    Record<string, RelationshipStatus>
  >({});
  const [sendingFriendRequestTo, setSendingFriendRequestTo] = useState<string | null>(null);
  const [friendRequestError, setFriendRequestError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const [selectedPrimaryFilter, setSelectedPrimaryFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const presenceByUserId = usePresenceStatusMap(suggestions.map((user) => user.id));

  const fetchSuggestions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getConnectionSuggestions();
      setSuggestions(data);
      const statuses = await Promise.all(
        data.map(async (user) => {
          try {
            return [user.id, await getRelationshipStatus(user.id)] as const;
          } catch {
            return [user.id, "none"] as const;
          }
        }),
      );
      setRelationshipStatuses(Object.fromEntries(statuses));
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load connection suggestions");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSuggestions();
  }, [fetchSuggestions]);

  const handleFriendRequest = useCallback(async (recipientId: string) => {
    if (sendingFriendRequestTo === recipientId) return;

    setSendingFriendRequestTo(recipientId);
    setFriendRequestError(null);
    try {
      const result = await sendFriendRequest(recipientId);
      setRelationshipStatuses((prev) => ({
        ...prev,
        [recipientId]: result.status,
      }));
    } catch (err: unknown) {
      setFriendRequestError(
        err instanceof Error ? err.message : "Failed to send friend request",
      );
    } finally {
      setSendingFriendRequestTo(null);
    }
  }, [sendingFriendRequestTo]);

  const handleSayHi = useCallback(async (recipientId: string) => {
    setSendingSayHiTo(recipientId);
    try {
      const result = await sayHiApi(recipientId);
      // Optimistically update the suggestion so the button switches to Chat
      setSuggestions((prev) =>
        prev.map((s) =>
          s.id === recipientId
            ? { ...s, hasSentSayHi: true, conversationId: result.conversationId }
            : s,
        ),
      );
    } catch (err: unknown) {
      console.error("Say Hi failed:", err);
    } finally {
      setSendingSayHiTo(null);
    }
  }, []);

  const handleChat = useCallback(
    (conversationId: string) => {
      navigate(`/messages?conversationId=${conversationId}`);
    },
    [navigate],
  );

  const filteredUsers = suggestions.filter((user) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      user.username.toLowerCase().includes(query) ||
      user.interests.some((interest) => interest.toLowerCase().includes(query)) ||
      (user.country && user.country.toLowerCase().includes(query));

    return matchesSearch;
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[820px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 text-start">
          <h1 className="text-2xl font-bold text-text-primary sm:text-3xl">
            Find Language Partners
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Connect with language learners from around the world
          </p>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search by name, country, or interests..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface pl-9 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

       
        

        {friendRequestError && (
          <div className="mb-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {friendRequestError}
          </div>
        )}

        {/* Content Area */}
        {isLoading ? (
          <div className="divide-y divide-border">
            <ConnectionListItemSkeleton />
            <ConnectionListItemSkeleton />
            <ConnectionListItemSkeleton />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center rounded-2xl border border-danger/30 bg-danger/5 p-6 my-6">
            <div className="rounded-full bg-danger/10 p-3 mb-3 text-danger">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-text-primary mb-1">
              Unable to load language partners
            </h3>
            <p className="text-sm text-text-secondary max-w-sm mb-4">
              {error}
            </p>
            <button
              onClick={() => void fetchSuggestions()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-text-primary transition-all hover:bg-primary-hover shadow-md shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        ) : filteredUsers.length > 0 ? (
          <div className="divide-y divide-border">
            {filteredUsers.map((user) => (
              <ConnectionListItem
                key={user.id}
                user={user}
                presenceStatus={presenceByUserId[user.id] ?? "offline"}
                isSendingSayHi={sendingSayHiTo === user.id}
                relationshipStatus={relationshipStatuses[user.id] ?? "none"}
                isSendingFriendRequest={sendingFriendRequestTo === user.id}
                onFriendRequest={handleFriendRequest}
                onSayHi={handleSayHi}
                onChat={handleChat}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-4">
              <UserPlus className="h-8 w-8 text-primary" />
            </div>
            <p className="text-base font-semibold text-text-primary">
              {searchQuery.trim()
                ? "No matching partners found"
                : "No reciprocal language partners available yet"}
            </p>
            <p className="mt-1 text-sm text-text-secondary max-w-sm">
              {searchQuery.trim()
                ? "Try adjusting your search query or filters to find other learners."
                : "We couldn't find any partners whose native and learning languages match yours right now. Check back soon!"}
            </p>
          </div>
        )}

       
      </div>
    </div>
  );
}