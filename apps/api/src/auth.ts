import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Db, Tx } from "./db/index.ts";
import { sessions, users } from "./db/schema.ts";
import { HttpError } from "./errors.ts";

export type User = { id: string; name: string; email: string; avatar: string | null };
export const publicUser = { id: users.id, name: users.name, email: users.email, avatar: users.avatar };

declare module "fastify" {
  interface FastifyRequest {
    user: User | null;
  }
}

const COOKIE = "logix_session";
const SESSION_DAYS = 30;

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 2 ** 26 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

/** Takes as long for an unknown account (no `stored`) as for a wrong password, so timing doesn't reveal accounts. */
export async function checkPassword(password: string, stored = `${"00".repeat(16)}:${"00".repeat(32)}`) {
  const [salt = "", key = ""] = stored.split(":");
  return timingSafeEqual(await derive(password, Buffer.from(salt, "hex")), Buffer.from(key, "hex"));
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const sessionToken = (req: FastifyRequest) =>
  req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`))?.[1];

function setCookie(reply: FastifyReply, token: string, maxAge: number) {
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  reply.header("set-cookie", `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

export async function startSession(db: Db | Tx, reply: FastifyReply, userId: string, workspaceId?: string) {
  const token = randomBytes(32).toString("base64url");
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db
    .insert(sessions)
    .values({ tokenHash: hashToken(token), userId, workspaceId, expiresAt: new Date(Date.now() + maxAge * 1000) });
  setCookie(reply, token, maxAge);
}

export async function endSession(db: Db, req: FastifyRequest, reply: FastifyReply) {
  const token = sessionToken(req);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  setCookie(reply, "", 0);
}

/** The user's sessions besides the one making this request: the other browsers they are signed in on. */
export const otherSessions = (req: FastifyRequest) =>
  and(
    eq(sessions.userId, req.user!.id),
    gt(sessions.expiresAt, new Date()),
    ne(sessions.tokenHash, hashToken(sessionToken(req) ?? "")),
  );

/** Who is making the request, and the workspace they last chose. */
export async function signedIn(db: Db, req: FastifyRequest) {
  const token = sessionToken(req);
  if (!token) return undefined;
  const [row] = await db
    .select({ user: publicUser, workspaceId: sessions.workspaceId })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row;
}

export async function chooseWorkspace(db: Db | Tx, req: FastifyRequest, workspaceId: string) {
  await db
    .update(sessions)
    .set({ workspaceId })
    .where(eq(sessions.tokenHash, hashToken(sessionToken(req) ?? "")));
}

/** Limits password guessing per account. Kept in memory, so it resets when the API restarts. */
export function createGuard(limit = 10, windowMs = 15 * 60 * 1000) {
  const attempts = new Map<string, { count: number; until: number }>();
  return {
    /** Counted before the password is checked, so parallel guesses can't slip through. */
    attempt(key: string) {
      const now = Date.now();
      for (const [k, entry] of attempts) if (entry.until <= now) attempts.delete(k);
      const entry = attempts.get(key) ?? { count: 0, until: now + windowMs };
      if (entry.count >= limit) throw new HttpError(429, "Too many attempts. Wait 15 minutes, then try again.");
      entry.count++;
      attempts.set(key, entry);
    },
    clear: (key: string) => attempts.delete(key),
  };
}
