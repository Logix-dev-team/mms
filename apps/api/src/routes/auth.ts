import { eq, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { checkPassword, createGuard, endSession, hashPassword, publicUser, startSession } from "../auth.ts";
import type { Db } from "../db/index.ts";
import { sessions, users } from "../db/schema.ts";
import { conflict, HttpError } from "../errors.ts";
import { accountSetup, login, passwordChange, profileUpdate } from "../schemas.ts";

export const authRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const guard = createGuard();
    const open = { config: { public: true } };

    /** What the sign-in page needs: who is signed in, and whether the first account still has to be made. */
    app.get("/auth/status", open, async (req) => ({ user: req.user, needsSetup: !(await db.$count(users)) }));

    /** Creates the first account. Closed as soon as one exists. */
    app.post("/auth/setup", { ...open, schema: { body: accountSetup } }, async (req, reply) => {
      const { name, email, password } = req.body;
      const passwordHash = await hashPassword(password);
      const user = await db.transaction(async (tx) => {
        // Makes two simultaneous requests take turns, so only one can be first.
        await tx.execute(sql`lock table ${users} in share row exclusive mode`);
        if (await tx.$count(users)) throw conflict("An account already exists. Sign in instead.");
        const [row] = await tx.insert(users).values({ name, email, passwordHash }).returning(publicUser);
        await startSession(tx, reply, row!.id);
        return row;
      });
      return reply.code(201).send(user);
    });

    app.post("/auth/login", { ...open, schema: { body: login } }, async (req, reply) => {
      const { email, password } = req.body;
      guard.attempt(email);
      const [row] = await db.select().from(users).where(eq(users.email, email));
      if (!(await checkPassword(password, row?.passwordHash)) || !row) {
        throw new HttpError(401, "That email and password don't match.");
      }
      guard.clear(email);
      await startSession(db, reply, row.id);
      return { id: row.id, name: row.name, email: row.email, avatar: row.avatar };
    });

    app.post("/auth/logout", open, async (req, reply) => {
      await endSession(db, req, reply);
      return reply.code(204).send();
    });

    app.get("/auth/me", async (req) => req.user);

    app.patch("/auth/me", { schema: { body: profileUpdate } }, async (req) => {
      const [row] = await db.update(users).set(req.body).where(eq(users.id, req.user!.id)).returning(publicUser);
      return row;
    });

    /** Signs out everywhere else, in case the old password was known to someone. */
    app.post("/auth/password", { schema: { body: passwordChange } }, async (req, reply) => {
      const { id, email } = req.user!;
      guard.attempt(email);
      const [row] = await db.select().from(users).where(eq(users.id, id));
      if (!row || !(await checkPassword(req.body.currentPassword, row.passwordHash))) {
        throw new HttpError(400, "The current password isn't right.");
      }
      guard.clear(email);
      const passwordHash = await hashPassword(req.body.newPassword);
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, id));
        await tx.delete(sessions).where(eq(sessions.userId, id));
        await startSession(tx, reply, id);
      });
      return reply.code(204).send();
    });
  };
