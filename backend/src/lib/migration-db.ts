import { Pool } from "pg";

function requireDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    throw new Error("Missing required environment variable: DATABASE_URL");
  }

  return databaseUrl;
}

export const migrationDb = new Pool({
  connectionString: requireDatabaseUrl(),
});