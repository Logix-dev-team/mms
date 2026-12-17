import { existsSync } from "node:fs";
import { createAmazon } from "./amazon.ts";
import { buildApp } from "./app.ts";
import { createDb, runMigrations } from "./db/index.ts";
import { databaseUrl } from "./db/url.ts";
import { createVault, keyFrom } from "./secrets.ts";
import { createNoon } from "./noon.ts";
import { createShopify } from "./shopify.ts";
import { syncDue } from "./sync.ts";
import { createWebsite } from "./website.ts";
import { createWooCommerce } from "./woocommerce.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

await runMigrations(databaseUrl());
const db = createDb(databaseUrl());

const services = {
  sources: { amazon: createAmazon(), wordpress: createWooCommerce(), shopify: createShopify(), noon: createNoon(), website: createWebsite() },
  vault: createVault(process.env.SECRET_KEY || keyFrom("secret.key")),
};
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
    await db.$disconnect();
  });
}
// The website forwards requests to this API, so nothing outside this machine needs to reach it.
await app.listen({ host: process.env.HOST ?? "127.0.0.1", port: Number(process.env.PORT ?? 4000) });
