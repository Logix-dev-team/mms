/** For someone who forgot their password: `npm run reset-password -w @logix/api -- name@example.com` */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { hashPassword } from "./auth.ts";
import { createDb } from "./db/index.ts";
import { databaseUrl } from "./db/url.ts";
import { sessions, users } from "./db/schema.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const email = process.argv[2]?.trim().toLowerCase();
const db = createDb(databaseUrl());
const password = randomBytes(12).toString("base64url");
const [user] = email
  ? await db
      .update(users)
      .set({ passwordHash: await hashPassword(password) })
      .where(eq(users.email, email))
      .returning()
  : [];
if (user) {
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  console.log(`New password for ${user.email}: ${password}\nSign in with it, then change it on the profile page.`);
} else {
  const accounts = await db.select({ email: users.email }).from(users);
  console.error(`Give the email of an account: ${accounts.map((a) => a.email).join(", ") || "there are none yet"}.`);
  process.exitCode = 1;
}
await db.$client.end();
