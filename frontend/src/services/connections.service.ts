import { apiRequest } from "./api";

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

export interface GetConnectionSuggestionsResponse {
  suggestions: ConnectionSuggestion[];
}

export interface GetConnectionSuggestionsOptions {
  limit?: number;
  excludeUserId?: string;
}

export async function getConnectionSuggestions(
  options?: GetConnectionSuggestionsOptions,
): Promise<ConnectionSuggestion[]> {
  const params = new URLSearchParams();
  if (options?.limit !== undefined) {
    params.set("limit", String(options.limit));
  }
  if (options?.excludeUserId) {
    params.set("excludeUserId", options.excludeUserId);
  }
  const query = params.toString();
  const endpoint = query
    ? `/connections/suggestions?${query}`
    : "/connections/suggestions";
  const data = await apiRequest<GetConnectionSuggestionsResponse>(endpoint);
  return data.suggestions;
}

export interface SayHiResponse {
  conversationId: string;
  alreadySent: boolean;
}

export async function sayHiApi(recipientId: string): Promise<SayHiResponse> {
  return apiRequest<SayHiResponse>("/conversations/say-hi", {
    method: "POST",
    body: JSON.stringify({ recipientId }),
  });
}
