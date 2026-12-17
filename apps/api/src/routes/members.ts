import { randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, gt, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { findRole, workspaceOf } from "../access.ts";
import { checkPassword, createGuard, hashPassword, hashToken, publicUser, startSession } from "../auth.ts";
import type { Db, Tx } from "../db/index.ts";
import { invites, members, roles, users, workspaces } from "../db/schema.ts";
import { conflict, HttpError, notFound } from "../errors.ts";
import { allowedBy, covers } from "../permissions.ts";
import {
  idParams,
  inviteAccept,
  inviteCreate,
  inviteToken,
  memberParams,
  memberUpdate,
  newPassword,
  roleCreate,
  roleUpdate,
} from "../schemas.ts";

const INVITE_DAYS = 7;

/**
 * Nobody can hand out, change or take away more than they have themselves. Without this, anyone who may
 * manage members could make themselves an owner.
 */
function requireCover(req: FastifyRequest, role: Parameters<typeof covers>[1]) {
  if (!covers(req.membership!.role, role)) {
    throw new HttpError(403, "That role allows more than yours does, so ask someone who has it.");
  }
}

export const memberRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const guard = createGuard();
    const manage = { access: "members.manage" } as const;

    app.get("/members", { config: manage }, (req) =>
      db
        .select({
          ...publicUser,
          joinedAt: members.createdAt,
          role: { id: roles.id, name: roles.name, isOwner: roles.isOwner },
        })
        .from(members)
        .innerJoin(users, eq(users.id, members.userId))
        .innerJoin(roles, eq(roles.id, members.roleId))
        .where(eq(members.workspaceId, workspaceOf(req).id))
        .orderBy(desc(roles.isOwner), asc(users.name)),
    );

    /** Someone else's membership. Locked, so that two owners can't remove each other at once. */
    async function othersMembership(tx: Tx, req: FastifyRequest, userId: string) {
      if (userId === req.user!.id) throw conflict("You can't change your own membership. Ask another member.");
      const workspaceId = workspaceOf(req).id;
      await tx.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.id, workspaceId)).for("update");
      const [actor] = await tx
        .select({ role: roles })
        .from(members)
        .innerJoin(roles, eq(roles.id, members.roleId))
        .where(and(eq(members.workspaceId, workspaceId), eq(members.userId, req.user!.id)));
      // Their own role may have changed while waiting for the lock.
      if (!actor || !allowedBy(actor.role).includes("members.manage")) {
        throw new HttpError(403, "Your role doesn't allow this.");
      }
      req.membership!.role = actor.role;
      const where = and(eq(members.workspaceId, workspaceId), eq(members.userId, userId));
      const [found] = await tx
        .select({ role: roles })
        .from(members)
        .innerJoin(roles, eq(roles.id, members.roleId))
        .where(where);
      if (!found) throw notFound("Member");
      requireCover(req, found.role);
      return where;
    }

    app.patch(
      "/members/:userId",
      { config: manage, schema: { params: memberParams, body: memberUpdate } },
      async (req, reply) => {
        await db.transaction(async (tx) => {
          const where = await othersMembership(tx, req, req.params.userId);
          const role = await findRole(tx, workspaceOf(req).id, req.body.roleId);
          requireCover(req, role);
          await tx.update(members).set({ roleId: role.id }).where(where);
        });
        return reply.code(204).send();
      },
    );

    /** Takes someone out of the workspace. Their account, and other workspaces, stay. */
    app.delete("/members/:userId", { config: manage, schema: { params: memberParams } }, async (req, reply) => {
      await db.transaction(async (tx) => {
        await tx.delete(members).where(await othersMembership(tx, req, req.params.userId));
      });
      return reply.code(204).send();
    });

    app.get("/roles", { config: manage }, async (req) => {
      const rows = await db
        .select({ role: roles, memberCount: count(members.userId) })
        .from(roles)
        .leftJoin(members, eq(members.roleId, roles.id))
        .where(eq(roles.workspaceId, workspaceOf(req).id))
        .groupBy(roles.id)
        .orderBy(desc(roles.isOwner), asc(roles.createdAt), desc(sql`cardinality(${roles.permissions})`));
      return rows.map(({ role, memberCount }) => ({
        id: role.id,
        name: role.name,
        isOwner: role.isOwner,
        permissions: allowedBy(role),
        memberCount,
        /** Whether the user may change it, or give it to someone. */
        mayGive: covers(req.membership!.role, role),
      }));
    });

    app.post("/roles", { config: manage, schema: { body: roleCreate } }, async (req, reply) => {
      requireCover(req, { ...req.body, isOwner: false });
      const [row] = await db
        .insert(roles)
        .values({ ...req.body, workspaceId: workspaceOf(req).id })
        .returning();
      return reply.code(201).send(row);
    });

    async function changeableRole(req: FastifyRequest, id: string) {
      const role = await findRole(db, workspaceOf(req).id, id);
      if (role.isOwner) throw conflict("The owner role always allows everything, so it can't be changed.");
      if (role.id === req.membership!.role.id) throw conflict("You can't change the role you have yourself.");
      requireCover(req, role);
      return role;
    }

    app.patch("/roles/:id", { config: manage, schema: { params: idParams, body: roleUpdate } }, async (req) => {
      const role = await changeableRole(req, req.params.id);
      requireCover(req, { ...role, ...req.body });
      const [row] = await db.update(roles).set(req.body).where(eq(roles.id, role.id)).returning();
      return row;
    });

    app.delete("/roles/:id", { config: manage, schema: { params: idParams } }, async (req, reply) => {
      const role = await changeableRole(req, req.params.id);
      await db.delete(roles).where(eq(roles.id, role.id));
      return reply.code(204).send();
    });

    app.get("/invites", { config: manage }, (req) =>
      db
        .select({
          id: invites.id,
          email: invites.email,
          expiresAt: invites.expiresAt,
          role: { id: roles.id, name: roles.name },
        })
        .from(invites)
        .innerJoin(roles, eq(roles.id, invites.roleId))
        .where(eq(invites.workspaceId, workspaceOf(req).id))
        .orderBy(desc(invites.createdAt)),
    );

    /**
     * Invites someone by email address. No email is sent: the token, shown only this once, goes into a link
     * for them. Inviting the same address again replaces the first invite, whose link stops working.
     */
    app.post("/invites", { config: manage, schema: { body: inviteCreate } }, async (req, reply) => {
      const { email, roleId } = req.body;
      const workspaceId = workspaceOf(req).id;
      const role = await findRole(db, workspaceId, roleId);
      requireCover(req, role);
      const [member] = await db
        .select({ id: users.id })
        .from(members)
        .innerJoin(users, eq(users.id, members.userId))
        .where(and(eq(members.workspaceId, workspaceId), eq(users.email, email)));
      if (member) throw conflict("They are already a member.");
      const token = randomBytes(32).toString("base64url");
      const fresh = {
        roleId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
        createdAt: new Date(),
      };
      const [row] = await db
        .insert(invites)
        .values({ ...fresh, workspaceId, email })
        .onConflictDoUpdate({ target: [invites.workspaceId, invites.email], set: fresh })
        .returning({ id: invites.id, email: invites.email, expiresAt: invites.expiresAt });
      return reply.code(201).send({ ...row, token });
    });

    app.delete("/invites/:id", { config: manage, schema: { params: idParams } }, async (req, reply) => {
      await db.delete(invites).where(eq(invites.id, req.params.id));
      return reply.code(204).send();
    });

    async function openInvite(tx: Db | Tx, token: string) {
      const [row] = await tx
        .select({ invite: invites, workspace: workspaces, role: roles, userId: users.id, hash: users.passwordHash })
        .from(invites)
        .innerJoin(workspaces, eq(workspaces.id, invites.workspaceId))
        .innerJoin(roles, eq(roles.id, invites.roleId))
        .leftJoin(users, eq(users.email, invites.email))
        .where(and(eq(invites.tokenHash, hashToken(token)), gt(invites.expiresAt, new Date())));
      if (!row) throw new HttpError(404, "This invite has expired or was withdrawn. Ask for a new one.");
      return row;
    }

    /** What an invite is for. The token is in the body, as addresses end up in logs. */
    app.post("/invites/open", { config: { access: "public" }, schema: { body: inviteToken } }, async (req) => {
      const { invite, workspace, role, userId } = await openInvite(db, req.body.token);
      return {
        email: invite.email,
        workspace: workspace.name,
        role: role.name,
        /** Whether they already have an account, and whether this browser is signed in to it. */
        hasAccount: userId !== null,
        signedIn: userId !== null && req.user?.id === userId,
      };
    });

    /** Joins the workspace, opening an account if the invited address has none, and signs in. */
    app.post(
      "/invites/accept",
      { config: { access: "public" }, schema: { body: inviteAccept } },
      async (req, reply) => {
        const { token, name, password } = req.body;
        const { invite, workspace, userId, hash } = await openInvite(db, token);
        let passwordHash: string | undefined;
        if (!userId) {
          if (!name) throw new HttpError(400, "Enter your name.");
          const checked = newPassword.safeParse(password ?? "");
          if (!checked.success) throw new HttpError(400, checked.error.issues[0]!.message);
          passwordHash = await hashPassword(checked.data);
        } else if (req.user?.id !== userId) {
          guard.attempt(invite.email);
          if (!(await checkPassword(password ?? "", hash ?? undefined))) {
            throw new HttpError(400, "That isn't the password of this account.");
          }
          guard.clear(invite.email);
        }
        await db.transaction(async (tx) => {
          // Deleting it first means that it works once, even when sent twice at the same time.
          const [used] = await tx
            .delete(invites)
            .where(and(eq(invites.id, invite.id), eq(invites.tokenHash, hashToken(token))))
            .returning();
          if (!used) throw new HttpError(404, "This invite has expired or was withdrawn. Ask for a new one.");
          const id =
            userId ??
            (
              await tx
                .insert(users)
                .values({ name: name!, email: invite.email, passwordHash: passwordHash! })
                .returning({ id: users.id })
            )[0]!.id;
          await tx
            .insert(members)
            .values({ workspaceId: workspace.id, userId: id, roleId: used.roleId })
            .onConflictDoNothing();
          await startSession(tx, reply, id, workspace.id);
        });
        return reply.code(204).send();
      },
    );
  };
