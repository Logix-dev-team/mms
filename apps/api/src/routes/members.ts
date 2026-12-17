import { randomBytes } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { findRole, workspaceOf } from "../access.ts";
import { checkPassword, createGuard, hashPassword, hashToken, publicUser, startSession } from "../auth.ts";
import { lockRow, type Db, type Tx } from "../db/index.ts";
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

    app.get("/members", { config: manage }, async (req) => {
      const rows = await db.member.findMany({
        where: { workspaceId: workspaceOf(req).id },
        select: {
          createdAt: true,
          user: { select: publicUser },
          role: { select: { id: true, name: true, isOwner: true } },
        },
        orderBy: [{ role: { isOwner: "desc" } }, { user: { name: "asc" } }],
      });
      return rows.map(({ user, role, createdAt }) => ({ ...user, joinedAt: createdAt, role }));
    });

    /** Someone else's membership. Locked, so that two owners can't remove each other at once. */
    async function othersMembership(tx: Tx, req: FastifyRequest, userId: string) {
      if (userId === req.user!.id) throw conflict("You can't change your own membership. Ask another member.");
      const workspaceId = workspaceOf(req).id;
      await lockRow(tx, "workspaces", workspaceId);
      const membership = (id: string) => ({ workspaceId_userId: { workspaceId, userId: id } });
      const actor = await tx.member.findUnique({ where: membership(req.user!.id), select: { role: true } });
      // Their own role may have changed while waiting for the lock.
      if (!actor || !allowedBy(actor.role).includes("members.manage")) {
        throw new HttpError(403, "Your role doesn't allow this.");
      }
      req.membership!.role = actor.role;
      const found = await tx.member.findUnique({ where: membership(userId), select: { role: true } });
      if (!found) throw notFound("Member");
      requireCover(req, found.role);
      return membership(userId);
    }

    app.patch(
      "/members/:userId",
      { config: manage, schema: { params: memberParams, body: memberUpdate } },
      async (req, reply) => {
        await db.$transaction(async (tx) => {
          const where = await othersMembership(tx, req, req.params.userId);
          const role = await findRole(tx, workspaceOf(req).id, req.body.roleId);
          requireCover(req, role);
          await tx.member.update({ where, data: { roleId: role.id } });
        });
        return reply.code(204).send();
      },
    );

    /** Takes someone out of the workspace. Their account, and other workspaces, stay. */
    app.delete("/members/:userId", { config: manage, schema: { params: memberParams } }, async (req, reply) => {
      await db.$transaction(async (tx) => {
        await tx.member.delete({ where: await othersMembership(tx, req, req.params.userId) });
      });
      return reply.code(204).send();
    });

    app.get("/roles", { config: manage }, async (req) => {
      const rows = await db.role.findMany({
        where: { workspaceId: workspaceOf(req).id },
        include: { _count: { select: { members: true } } },
      });
      // The starting roles were all made at once, so those go by how much they allow.
      rows.sort(
        (a, b) =>
          Number(b.isOwner) - Number(a.isOwner) ||
          a.createdAt.getTime() - b.createdAt.getTime() ||
          b.permissions.length - a.permissions.length,
      );
      return rows.map(({ _count, ...role }) => ({
        id: role.id,
        name: role.name,
        isOwner: role.isOwner,
        permissions: allowedBy(role),
        memberCount: _count.members,
        /** Whether the user may change it, or give it to someone. */
        mayGive: covers(req.membership!.role, role),
      }));
    });

    app.post("/roles", { config: manage, schema: { body: roleCreate } }, async (req, reply) => {
      requireCover(req, { ...req.body, isOwner: false });
      const row = await db.role.create({ data: { ...req.body, workspaceId: workspaceOf(req).id } });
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
      return db.role.update({ where: { id: role.id }, data: req.body });
    });

    app.delete("/roles/:id", { config: manage, schema: { params: idParams } }, async (req, reply) => {
      const role = await changeableRole(req, req.params.id);
      await db.role.delete({ where: { id: role.id } });
      return reply.code(204).send();
    });

    app.get("/invites", { config: manage }, (req) =>
      db.invite.findMany({
        where: { workspaceId: workspaceOf(req).id },
        select: { id: true, email: true, expiresAt: true, role: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      }),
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
      if (await db.member.count({ where: { workspaceId, user: { email } } })) throw conflict("They are already a member.");
      const token = randomBytes(32).toString("base64url");
      const fresh = {
        roleId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
        createdAt: new Date(),
      };
      const row = await db.invite.upsert({
        where: { workspaceId_email: { workspaceId, email } },
        create: { ...fresh, workspaceId, email },
        update: fresh,
        select: { id: true, email: true, expiresAt: true },
      });
      return reply.code(201).send({ ...row, token });
    });

    app.delete("/invites/:id", { config: manage, schema: { params: idParams } }, async (req, reply) => {
      await db.invite.deleteMany({ where: { id: req.params.id } });
      return reply.code(204).send();
    });

    /** An invite, with the account its address already has, if any. */
    async function openInvite(token: string) {
      const invite = await db.invite.findUnique({
        where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
        include: { workspace: true, role: true },
      });
      if (!invite) throw new HttpError(404, "This invite has expired or was withdrawn. Ask for a new one.");
      return { invite, user: await db.user.findUnique({ where: { email: invite.email } }) };
    }

    /** What an invite is for. The token is in the body, as addresses end up in logs. */
    app.post("/invites/open", { config: { access: "public" }, schema: { body: inviteToken } }, async (req) => {
      const { invite, user } = await openInvite(req.body.token);
      return {
        email: invite.email,
        workspace: invite.workspace.name,
        role: invite.role.name,
        /** Whether they already have an account, and whether this browser is signed in to it. */
        hasAccount: user !== null,
        signedIn: user !== null && req.user?.id === user.id,
      };
    });

    /** Joins the workspace, opening an account if the invited address has none, and signs in. */
    app.post(
      "/invites/accept",
      { config: { access: "public" }, schema: { body: inviteAccept } },
      async (req, reply) => {
        const { token, name, password } = req.body;
        const { invite, user } = await openInvite(token);
        let passwordHash: string | undefined;
        if (!user) {
          if (!name) throw new HttpError(400, "Enter your name.");
          const checked = newPassword.safeParse(password ?? "");
          if (!checked.success) throw new HttpError(400, checked.error.issues[0]!.message);
          passwordHash = await hashPassword(checked.data);
        } else if (req.user?.id !== user.id) {
          guard.attempt(invite.email);
          if (!(await checkPassword(password ?? "", user.passwordHash))) {
            throw new HttpError(400, "That isn't the password of this account.");
          }
          guard.clear(invite.email);
        }
        await db.$transaction(async (tx) => {
          // Deleting it first means that it works once, even when sent twice at the same time.
          const used = await tx.invite.deleteMany({ where: { id: invite.id, tokenHash: hashToken(token) } });
          if (!used.count) throw new HttpError(404, "This invite has expired or was withdrawn. Ask for a new one.");
          const { id } =
            user ?? (await tx.user.create({ data: { name: name!, email: invite.email, passwordHash: passwordHash! } }));
          const { workspaceId, roleId } = invite;
          // Does nothing for someone who is a member by now.
          await tx.member.createMany({ data: { workspaceId, userId: id, roleId }, skipDuplicates: true });
          await startSession(tx, reply, id, workspaceId);
        });
        return reply.code(204).send();
      },
    );
  };
