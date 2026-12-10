import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PoolClient } from "pg";

const migrationHistoryTable = "schema_migrations";

function getMigrationPath(): string {
  const migrationPath = process.argv.slice(2);

  if (migrationPath.length !== 1) {
    throw new Error("Usage: npm run db:migrate -- <path-to-migration.sql>");
  }

  return migrationPath[0];
}

async function readMigrationFile(): Promise<{ name: string; sql: string }> {
  const migrationPath = getMigrationPath();
  const resolvedPath = path.resolve(process.cwd(), migrationPath);

  if (path.extname(resolvedPath).toLowerCase() !== ".sql") {
    throw new Error("Migration file must have a .sql extension");
  }

  let sql: string;

  try {
    sql = await readFile(resolvedPath, "utf8");
  } catch {
    throw new Error(`Migration file not found: ${migrationPath}`);
  }

  if (!sql.trim()) {
    throw new Error("Migration file must not be empty");
  }

  return {
    name: path.basename(resolvedPath),
    sql,
  };
}

async function migrate(): Promise<void> {
  const migration = await readMigrationFile();
  const { migrationDb } = await import("../src/lib/migration-db.js");
  let client: PoolClient | undefined;

  try {
    client = await migrationDb.connect();
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${migrationHistoryTable} (
        id BIGSERIAL PRIMARY KEY,
        migration_name TEXT NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const existingMigration = await client.query(
      `SELECT 1 FROM ${migrationHistoryTable} WHERE migration_name = $1`,
      [migration.name],
    );

    if (existingMigration.rowCount) {
      console.log(`Migration: ${migration.name}`);
      console.log("Status: already applied");
      return;
    }

    await client.query("BEGIN");

    try {
      await client.query(migration.sql);
      await client.query(
        `INSERT INTO ${migrationHistoryTable} (migration_name) VALUES ($1)`,
        [migration.name],
      );
      await client.query("COMMIT");
      console.log(`Migration: ${migration.name}`);
      console.log("Status: applied");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } finally {
    client?.release();
    await migrationDb.end();
  }
}

try {
  await migrate();
} catch (error) {
  const message = error instanceof Error ? error.message : "Migration failed";
  console.error(`[Migration] ${message}`);
  process.exitCode = 1;
}