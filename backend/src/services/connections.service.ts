import { supabaseAdmin } from "../lib/supabase.js";

export interface ConnectionSuggestion {
  id: string;
  username: string;
  profileImage: string | null;
  nativeLanguage: string | null;
  learningLanguage: string | null;
  country: string | null;
  level: string | null;
  interests: string[];
  hasSentSayHi: boolean;
  conversationId: string | null;
}

export class ProfileNotFoundError extends Error {
  public readonly statusCode = 404;

  constructor(message = "User profile not found") {
    super(message);
    this.name = "ProfileNotFoundError";
  }
}

export class MissingLanguagePreferencesError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Profile is missing required language preferences") {
    super(message);
    this.name = "MissingLanguagePreferencesError";
  }
}

function normalizeInterests(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

export interface GetConnectionSuggestionsOptions {
  limit?: number;
  excludeUserId?: string;
}

interface CandidateProfileRow {
  id: string;
  username: string;
  profile_image: string | null;
  native_language: string | null;
  learning_language: string | null;
  country: string | null;
  level: string | null;
  interests: unknown;
}

function quotePostgrestValue(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export async function getConnectionSuggestionsForUser(
  userId: string,
  options: GetConnectionSuggestionsOptions = {},
): Promise<{ suggestions: ConnectionSuggestion[] }> {
  const { data: currentProfile, error: currentProfileError } = await supabaseAdmin
    .from("profiles")
    .select("id, native_language, learning_language")
    .eq("id", userId)
    .maybeSingle();

  if (currentProfileError) {
    throw new Error(currentProfileError.message || "Failed to load current profile");
  }

  if (!currentProfile) {
    throw new ProfileNotFoundError();
  }

  if (!currentProfile.native_language || !currentProfile.learning_language) {
    throw new MissingLanguagePreferencesError();
  }

  const { data: friendships, error: friendshipsError } = await supabaseAdmin
    .from("friendships")
    .select("user_one_id, user_two_id")
    .or(`user_one_id.eq.${userId},user_two_id.eq.${userId}`);

  if (friendshipsError) {
    throw new Error(friendshipsError.message || "Failed to load existing friendships");
  }

  const excludedIds = new Set<string>([userId]);
  for (const friendship of friendships ?? []) {
    excludedIds.add(
      friendship.user_one_id === userId
        ? friendship.user_two_id
        : friendship.user_one_id,
    );
  }
  if (options.excludeUserId) {
    excludedIds.add(options.excludeUserId);
  }

  const nativeQuoted = quotePostgrestValue(currentProfile.native_language);
  const learningQuoted = quotePostgrestValue(currentProfile.learning_language);

  let candidatesQuery = supabaseAdmin
    .from("profiles")
    .select(
      "id, username, profile_image, native_language, learning_language, country, level, interests",
    )
    .neq("id", userId)
    .not("native_language", "is", null)
    .not("learning_language", "is", null)
    .or(
      [
        `native_language.eq.${learningQuoted}`,
        `learning_language.eq.${nativeQuoted}`,
        `native_language.eq.${nativeQuoted}`,
        `learning_language.eq.${learningQuoted}`,
      ].join(","),
    )
    .order("username", { ascending: true });

  if (options.excludeUserId && options.excludeUserId !== userId) {
    candidatesQuery = candidatesQuery.neq("id", options.excludeUserId);
  }

  const { data: candidates, error: matchesError } = await candidatesQuery;

  if (matchesError) {
    throw new Error(matchesError.message || "Failed to load matching profiles");
  }

  const mutualMatches: CandidateProfileRow[] = [];
  const oneSideMatches: CandidateProfileRow[] = [];
  const seenIds = new Set<string>();

  for (const profile of (candidates ?? []) as CandidateProfileRow[]) {
    if (excludedIds.has(profile.id) || seenIds.has(profile.id)) {
      continue;
    }
    seenIds.add(profile.id);

    const isMutual =
      profile.native_language === currentProfile.learning_language &&
      profile.learning_language === currentProfile.native_language;

    if (isMutual) {
      mutualMatches.push(profile);
    } else {
      oneSideMatches.push(profile);
    }
  }

  const rankedMatches = [...mutualMatches, ...oneSideMatches];
  const matchList =
    options.limit !== undefined
      ? rankedMatches.slice(0, options.limit)
      : rankedMatches;

  // Batch-load conversations where the current user is the initiator,
  // limited to suggestions in the result set. Avoids N+1 per-user queries.
  const matchIds = matchList.map((p) => p.id);
  const sayHiMap = new Map<string, string>(); // recipientId -> conversationId

  if (matchIds.length > 0) {
    // Conversations where the current user is the initiator and
    // the other participant is in the suggestions list.
    const { data: initiatedConvs, error: convError } = await supabaseAdmin
      .from("conversations")
      .select("id, user_one_id, user_two_id, initiated_by")
      .eq("initiated_by", userId)
      .or(
        matchIds
          .map((id) => `user_one_id.eq.${id},user_two_id.eq.${id}`)
          .join(","),
      );

    if (convError) {
      throw new Error(convError.message || "Failed to load conversation state");
    }

    for (const conv of initiatedConvs ?? []) {
      const otherId = conv.user_one_id === userId ? conv.user_two_id : conv.user_one_id;
      sayHiMap.set(otherId, conv.id);
    }
  }

  return {
    suggestions: matchList.map((profile) => ({
      id: profile.id,
      username: profile.username,
      profileImage: profile.profile_image ?? null,
      nativeLanguage: profile.native_language ?? null,
      learningLanguage: profile.learning_language ?? null,
      country: profile.country ?? null,
      level: profile.level ?? null,
      interests: normalizeInterests(profile.interests),
      hasSentSayHi: sayHiMap.has(profile.id),
      conversationId: sayHiMap.get(profile.id) ?? null,
    })),
  };
}
