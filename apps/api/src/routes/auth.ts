import { eq, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { checkPassword, createGuard, endSession, hashPassword, otherSessions, publicUser, startSession } from "../auth.ts";
import type { Db } from "../db/index.ts";
import { sessions, users } from "../db/schema.ts";
import { conflict, HttpError } from "../errors.ts";
import { login, passwordChange, profileUpdate, signUp } from "../schemas.ts";
import { createWorkspace, signUpIsOpen } from "../workspaces.ts";

export const authRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const guard = createGuard();
    const open = { config: { access: "public" } } as const;
    const account = { config: { access: "account" } } as const;

    /** What the sign-in page needs. With no accounts at all, it starts with opening one. */
    app.get("/auth/status", open, async (req) => {
      const isFirst = !(await db.$count(users));
      return { user: req.user, isFirst, canSignUp: isFirst || signUpIsOpen() };
    });

    /** Opens an account with a workspace of its own. The first one can always be opened. */
    app.post("/auth/signup", { ...open, schema: { body: signUp } }, async (req, reply) => {
      const { name, email, password, workspace } = req.body;
      if (!signUpIsOpen() && (await db.$count(users))) {
        throw new HttpError(403, "New accounts are by invitation only. Ask someone in your team to invite you.");
      }
      const passwordHash = await hashPassword(password);
      const user = await db.transaction(async (tx) => {
        // Makes simultaneous requests take turns, so that only one can be first when sign-up is closed.
        await tx.execute(sql`lock table ${users} in share row exclusive mode`);
        if (!signUpIsOpen() && (await tx.$count(users))) throw conflict("An account already exists. Sign in instead.");
        const [row] = await tx.insert(users).values({ name, email, passwordHash }).returning(publicUser);
        const { id } = await createWorkspace(tx, workspace, row!.id);
        await startSession(tx, reply, row!.id, id);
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

    app.get("/auth/me", account, async (req) => req.user);

    app.patch("/auth/me", { ...account, schema: { body: profileUpdate } }, async (req) => {
      const [row] = await db.update(users).set(req.body).where(eq(users.id, req.user!.id)).returning(publicUser);
      return row;
    });

    app.get("/auth/sessions", account, async (req) => ({ others: await db.$count(sessions, otherSessions(req)) }));

    /** Signs out everywhere but here. */
    app.delete("/auth/sessions", account, async (req, reply) => {
      await db.delete(sessions).where(otherSessions(req));
      return reply.code(204).send();
    });

    /** Signs out everywhere else, in case the old password was known to someone. */
    app.post("/auth/password", { ...account, schema: { body: passwordChange } }, async (req, reply) => {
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
        await startSession(tx, reply, id, req.membership?.workspace.id);
      });
      return reply.code(204).send();
    });
  };
