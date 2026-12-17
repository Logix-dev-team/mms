import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { workspaceOf } from "../access.ts";
import { chooseWorkspace } from "../auth.ts";
import type { Db } from "../db/index.ts";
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
      const own = await db.member.findMany({
        where: { userId: req.user!.id },
        select: { workspace: { select: { id: true, name: true, logo: true } } },
        orderBy: { createdAt: "asc" },
      });
      return {
        user: req.user,
        workspace: membership?.workspace ?? null,
        role: membership && { id: membership.role.id, name: membership.role.name, isOwner: membership.role.isOwner },
        permissions: membership ? allowedBy(membership.role) : [],
        workspaces: own.map((m) => m.workspace),
        canAddWorkspace: signUpIsOpen(),
      };
    });

    /** Changes the name, the logo, or what new items start with. Nothing that already exists changes. */
    app.patch(
      "/workspace",
      { config: { access: "settings.manage" }, schema: { body: workspaceUpdate } },
      (req) => db.workspace.update({ where: { id: workspaceOf(req).id }, data: req.body }),
    );

    /** Opens another workspace and goes to it. */
    app.post(
      "/workspaces",
      { config: { access: "account" }, schema: { body: workspaceCreate } },
      async (req, reply) => {
        if (!signUpIsOpen()) throw new HttpError(403, "New workspaces can't be opened here.");
        const created = await db.$transaction(async (tx) => {
          const workspace = await createWorkspace(tx, req.body.name, req.user!.id);
          await chooseWorkspace(tx, req, workspace.id);
          return workspace;
        });
        return reply.code(201).send(created);
      },
    );

    /** Goes to another of the user's workspaces, in this browser only. */
    app.post("/workspace/switch", { config: { access: "account" }, schema: { body: idParams } }, async (req, reply) => {
      const found = await db.member.count({ where: { workspaceId: req.body.id, userId: req.user!.id } });
      if (!found) throw notFound("Workspace");
      await chooseWorkspace(db, req, req.body.id);
      return reply.code(204).send();
    });
  };
