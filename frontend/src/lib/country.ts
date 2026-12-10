/**
 * Maps common country names (lowercase) to their ISO 3166-1 alpha-2 codes.
 * Used to derive flag image URLs from the `country` field returned by the backend.
 */
export const COUNTRY_CODE_MAP: Record<string, string> = {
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

export interface ResolvedCountry {
  /** ISO 3166-1 alpha-2 code (uppercase), e.g. "IN". "UN" when unknown. */
  code: string;
  /** Full flagcdn.com image URL ready for use in an <img> src. */
  flagUrl: string;
  /** Whether a real country was resolved (false means the country is unknown). */
  known: boolean;
}

/**
 * Resolves a country name (or ISO code) returned by the backend into a
 * 2-letter ISO code and a flagcdn.com flag URL.
 *
 * - Accepts full country names ("India"), 2-letter ISO codes ("IN"), and null/undefined.
 * - Falls back to the UN flag when the country is missing or unrecognised.
 * - Case-insensitive.
 */
export function resolveCountry(country: string | null | undefined): ResolvedCountry {
  if (!country || !country.trim()) {
    return { code: "UN", flagUrl: "https://flagcdn.com/w40/un.png", known: false };
  }

  const trimmed = country.trim();

  // Already a 2-letter ISO code
  if (trimmed.length === 2) {
    const code = trimmed.toLowerCase();
    return {
      code: code.toUpperCase(),
      flagUrl: `https://flagcdn.com/w40/${code}.png`,
      known: true,
    };
  }

  const mappedCode = COUNTRY_CODE_MAP[trimmed.toLowerCase()];
  if (mappedCode) {
    return {
      code: mappedCode.toUpperCase(),
      flagUrl: `https://flagcdn.com/w40/${mappedCode}.png`,
      known: true,
    };
  }

  // Unrecognised country name — hide the flag rather than show a broken image
  return { code: "UN", flagUrl: "https://flagcdn.com/w40/un.png", known: false };
}
