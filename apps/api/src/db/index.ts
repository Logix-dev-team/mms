import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import * as schema from "./schema.ts";

export function createDb(url: string) {
  const pool = new pg.Pool({ connectionString: url });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (err) => console.error("Idle database connection failed:", err.message));
  return drizzle(pool, { schema });
}

export type Db = ReturnType<typeof createDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function runMigrations(db: Db) {
  return migrate(db, { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
}
