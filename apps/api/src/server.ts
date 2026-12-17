import { existsSync } from "node:fs";
import { buildApp } from "./app.ts";
import { createDb, runMigrations } from "./db/index.ts";
import { databaseUrl } from "./db/url.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const db = createDb(databaseUrl());
await runMigrations(db);

const app = buildApp(db, process.env.UPLOAD_DIR ?? "uploads", { logger: true });
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.$client.end();
  });
}
// The website forwards requests to this API, so nothing outside this machine needs to reach it.
await app.listen({ host: process.env.HOST ?? "127.0.0.1", port: Number(process.env.PORT ?? 4000) });
