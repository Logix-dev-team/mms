import type { FastifyInstance, FastifyRequest } from "fastify";
import { signedIn } from "./auth.ts";
import { sql, type Db, type Sql, type Tx } from "./db/index.ts";
import { HttpError, notFound } from "./errors.ts";
import { Prisma, type Role, type Workspace } from "./generated/prisma/client.ts";
import { allowedBy, type Permission } from "./permissions.ts";

/**
 * Who may call a route. Every route has to say, or the API doesn't start:
 * - "public": anyone
 * - "account": anyone signed in, even without a workspace
 * - "member": every member of the workspace
 * - a permission, or a list of them when any one will do
 */
export type Access = "public" | "account" | "member" | Permission | Permission[];

type Membership = { workspace: Workspace; role: Role };

declare module "fastify" {
  interface FastifyInstance {
    /** Every route there is, for the tests. */
    guarded: { method: string; url: string }[];
  }
  interface FastifyContextConfig {
    access?: Access;
  }
  interface FastifyRequest {
    /** The workspace being looked at, and the user's role in it. Null only on public and account routes. */
    membership: Membership | null;
  }
}

/** How to tell whether the thing each kind of address is about belongs to a workspace. */
const owners: Record<string, { name: string; count: (db: Db, id: string, workspaceId: string) => Promise<number> }> = {
  marketplaces: { name: "Marketplace", count: (db, id, workspaceId) => db.marketplace.count({ where: { id, workspaceId } }) },
  products: { name: "Product", count: (db, id, workspaceId) => db.product.count({ where: { id, marketplace: { workspaceId } } }) },
  variants: { name: "Variant", count: (db, id, workspaceId) => db.variant.count({ where: { id, marketplace: { workspaceId } } }) },
  orders: { name: "Order", count: (db, id, workspaceId) => db.order.count({ where: { id, marketplace: { workspaceId } } }) },
  campaigns: { name: "Campaign", count: (db, id, workspaceId) => db.campaign.count({ where: { id, marketplace: { workspaceId } } }) },
  transfers: { name: "Transfer", count: (db, id, workspaceId) => db.transfer.count({ where: { id, workspaceId } }) },
  roles: { name: "Role", count: (db, id, workspaceId) => db.role.count({ where: { id, workspaceId } }) },
  invites: { name: "Invite", count: (db, id, workspaceId) => db.invite.count({ where: { id, workspaceId } }) },
};

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** "products" for /products/:id and everything under it. */
const subjectOf = (url: string) => url.match(/^\/(\w+)\/:id(\/|$)/)?.[1];

/**
 * Checks every request before its route runs: that the user is signed in, that their role allows it, and
 * that the address is about something in their workspace. Anything else looks as if it doesn't exist.
 *
 * Routes still have to keep their lists, and any ids in the body, to the workspace. See `inScope`.
 */
export function guardRoutes(app: FastifyInstance, db: Db) {
  app.decorate("guarded", []);
  app.decorateRequest("membership", null);
  app.addHook("onRoute", (route) => {
    const access = route.config?.access;
    if (!access) throw new Error(`${route.method} ${route.url} doesn't say who may use it. Set config.access.`);
    for (const method of [route.method].flat()) app.guarded.push({ method, url: route.url });
    const subject = subjectOf(route.url);
    if (subject && !owners[subject]) throw new Error(`Add "${subject}" to owners in access.ts for ${route.url}.`);
  });
  app.addHook("onRequest", async (req) => {
    // Missing only when there is no such route.
    const access = req.routeOptions.config.access ?? "account";
    const session = await signedIn(db, req);
    req.user = session?.user ?? null;
    if (access === "public") return;
    if (!session) throw new HttpError(401, "Sign in to continue.");
    req.membership = await findMembership(db, session.user.id, session.workspaceId);
    if (access === "account") return;
    if (!req.membership) throw new HttpError(403, "You aren't a member of a workspace.");
    if (access !== "member" && ![access].flat().some((p) => can(req, p))) {
      throw new HttpError(403, "Your role doesn't allow this.");
    }
    const owner = owners[subjectOf(req.routeOptions.url ?? "") ?? ""];
    const { id } = req.params as { id?: string };
    // An id that isn't one is turned down when the route checks its input.
    if (owner && id && uuid.test(id)) {
      if (!(await owner.count(db, id, req.membership.workspace.id))) throw notFound(owner.name);
    }
  });
  // Costs come along with variants in many places, so they are taken out in one.
  app.addHook("preSerialization", async (req, _reply, body) =>
    !req.membership || can(req, "sales.view") ? body : withoutCosts(body),
  );
}

function withoutCosts(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutCosts);
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === "costCents" ? null : withoutCosts(v)]));
}

/** The membership in the workspace given, or else in the one joined first. */
export async function findMembership(db: Tx, userId: string, workspaceId: string | null) {
  const own = await db.member.findMany({
    where: { userId },
    select: { workspace: true, role: true },
    orderBy: { createdAt: "asc" },
  });
  return own.find((m) => m.workspace.id === workspaceId) ?? own[0] ?? null;
}

export const can = (req: FastifyRequest, permission: Permission) =>
  Boolean(req.membership && allowedBy(req.membership.role).includes(permission));

/** For routes that need a workspace. */
export function workspaceOf(req: FastifyRequest) {
  if (!req.membership) throw new HttpError(403, "You aren't a member of a workspace.");
  return req.membership.workspace;
}

/** What a list or report covers: a workspace's marketplaces, or just some of them. */
export type Scope = { workspaceId: string; marketplaceIds?: string[] };
export const scopeOf = (req: FastifyRequest, marketplaceIds?: string[]): Scope => ({
  workspaceId: workspaceOf(req).id,
  marketplaceIds,
});

/** The marketplaces in the scope. Every list and report needs it, or `inScope`. */
export const ofScope = ({ workspaceId, marketplaceIds }: Scope) => ({
  workspaceId,
  ...(marketplaceIds?.length && { id: { in: marketplaceIds } }),
});

/** The same in SQL: true when a column holding a marketplace's id is in the scope. */
export const inScope = (column: Sql, { workspaceId, marketplaceIds }: Scope) => sql`${column} in (
  select scoped.id from marketplaces scoped
  where scoped.workspace_id = ${workspaceId} ${
    marketplaceIds?.length ? sql`and scoped.id in (${Prisma.join(marketplaceIds)})` : Prisma.empty
  }
)`;

/** A role of this workspace, by id. */
export async function findRole(db: Tx, workspaceId: string, roleId: string) {
  const role = await db.role.findUnique({ where: { id: roleId, workspaceId } });
  if (!role) throw notFound("Role");
  return role;
}
