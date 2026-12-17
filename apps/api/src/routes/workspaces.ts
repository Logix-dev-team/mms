import { and, asc, eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { workspaceOf } from "../access.ts";
import { chooseWorkspace } from "../auth.ts";
import type { Db } from "../db/index.ts";
import { members, workspaces } from "../db/schema.ts";
import { HttpError, notFound } from "../errors.ts";
import { allowedBy } from "../permissions.ts";
import { idParams, workspaceCreate, workspaceUpdate } from "../schemas.ts";
import { createWorkspace, signUpIsOpen } from "../workspaces.ts";

export const workspaceRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /** Who is signed in, where, and what they may do there. `workspace` and `role` are null without one. */
    app.get("/me", { config: { access: "account" } }, async (req) => {
      const { membership } = req;
      const own = await db
        .select({ id: workspaces.id, name: workspaces.name, logo: workspaces.logo })
        .from(members)
        .innerJoin(workspaces, eq(workspaces.id, members.workspaceId))
        .where(eq(members.userId, req.user!.id))
        .orderBy(asc(members.createdAt));
      return {
        user: req.user,
        workspace: membership?.workspace ?? null,
        role: membership && { id: membership.role.id, name: membership.role.name, isOwner: membership.role.isOwner },
        permissions: membership ? allowedBy(membership.role) : [],
        workspaces: own,
        canAddWorkspace: signUpIsOpen(),
      };
    });

    /** Changes the name, the logo, or what new items start with. Nothing that already exists changes. */
    app.patch(
      "/workspace",
      { config: { access: "settings.manage" }, schema: { body: workspaceUpdate } },
      async (req) => {
        const [row] = await db
          .update(workspaces)
          .set(req.body)
          .where(eq(workspaces.id, workspaceOf(req).id))
          .returning();
        return row;
      },
    );

    /** Opens another workspace and goes to it. */
    app.post(
      "/workspaces",
      { config: { access: "account" }, schema: { body: workspaceCreate } },
      async (req, reply) => {
        if (!signUpIsOpen()) throw new HttpError(403, "New workspaces can't be opened here.");
        const created = await db.transaction(async (tx) => {
          const workspace = await createWorkspace(tx, req.body.name, req.user!.id);
          await chooseWorkspace(tx, req, workspace.id);
          return workspace;
        });
        return reply.code(201).send(created);
      },
    );

    /** Goes to another of the user's workspaces, in this browser only. */
    app.post("/workspace/switch", { config: { access: "account" }, schema: { body: idParams } }, async (req, reply) => {
      const found = await db.$count(
        members,
        and(eq(members.workspaceId, req.body.id), eq(members.userId, req.user!.id)),
      );
      if (!found) throw notFound("Workspace");
      await chooseWorkspace(db, req, req.body.id);
      return reply.code(204).send();
    });
  };
