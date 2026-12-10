export function getAllowedFrontendOrigins(): string[] {
  const configured = process.env.FRONTEND_URLS?.trim();
  const origins = configured
    ? configured.split(",").map((origin) => origin.trim()).filter(Boolean)
    : [];

  return [...new Set(["http://localhost:5173", ...origins])];
}
