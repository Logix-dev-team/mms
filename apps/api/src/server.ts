import { existsSync } from "node:fs";
import { createAmazon } from "./amazon/client.ts";
import { syncDue } from "./amazon/sync.ts";
import { buildApp } from "./app.ts";
import { createDb, runMigrations } from "./db/index.ts";
import { databaseUrl } from "./db/url.ts";
import { createVault, keyFrom } from "./secrets.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const db = createDb(databaseUrl());
await runMigrations(db);

const services = { amazon: createAmazon(), vault: createVault(process.env.SECRET_KEY || keyFrom("secret.key")) };
const app = buildApp(db, process.env.UPLOAD_DIR ?? "uploads", services, { logger: true });
let syncing: Promise<void> | undefined;
const timer = setInterval(() => {
  syncing ??= syncDue(db, services)
    .catch((error) => app.log.error(error))
    .finally(() => (syncing = undefined));
}, 60_000);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    clearInterval(timer);
    await app.close();
    await syncing;
    await db.$client.end();
  });
}
// The website forwards requests to this API, so nothing outside this machine needs to reach it.
await app.listen({ host: process.env.HOST ?? "127.0.0.1", port: Number(process.env.PORT ?? 4000) });
