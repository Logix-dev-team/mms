/** For someone who forgot their password: `npm run reset-password -w @logix/api -- name@example.com` */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { hashPassword } from "./auth.ts";
import { createDb } from "./db/index.ts";
import { databaseUrl } from "./db/url.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const email = process.argv[2]?.trim().toLowerCase();
const db = createDb(databaseUrl());
const password = randomBytes(12).toString("base64url");
const [user] = email
  ? await db.user.updateManyAndReturn({ where: { email }, data: { passwordHash: await hashPassword(password) } })
  : [];
if (user) {
  await db.session.deleteMany({ where: { userId: user.id } });
  console.log(`New password for ${user.email}: ${password}\nSign in with it, then change it on the profile page.`);
} else {
  const accounts = await db.user.findMany({ select: { email: true } });
  console.error(`Give the email of an account: ${accounts.map((a) => a.email).join(", ") || "there are none yet"}.`);
  process.exitCode = 1;
}
await db.$disconnect();
