import type { Role as StoredRole } from "./generated/prisma/client.ts";

/**
 * Everything a role can allow, with what else each one needs to be of use. The website explains them, in
 * lib/permissions.ts. Everyone in a workspace can see its name and the names of its marketplaces.
 */
const needs = {
  "products.view": [],
  "products.manage": ["products.view"],
  "stock.manage": ["products.view"],
  "orders.view": [],
  // The items of an order are picked from the products.
  "orders.manage": ["orders.view", "products.view"],
  "ads.view": [],
  "ads.manage": ["ads.view"],
  /** Revenue, unit costs and profit, wherever they are shown. */
  "sales.view": [],
  "reports.download": [],
  "marketplaces.manage": ["products.view"],
  "settings.manage": [],
  "members.manage": [],
} as const;

export type Permission = keyof typeof needs;
export const permissions = Object.keys(needs) as [Permission, ...Permission[]];

/** The permissions with everything they need, each once and in the order above. */
export function complete(chosen: readonly Permission[]) {
  const all = new Set(chosen.flatMap((p) => [p, ...needs[p]]));
  return permissions.filter((p) => all.has(p));
}

/** What a new workspace starts with. All but the owner can be changed. Migration 0013 has the same list. */
export const startingRoles: { name: string; isOwner?: boolean; permissions: Permission[] }[] = [
  { name: "Owner", isOwner: true, permissions: [] },
  { name: "Admin", permissions: [...permissions] },
  {
    name: "Manager",
    permissions: permissions.filter((p) => p !== "settings.manage" && p !== "members.manage"),
  },
  { name: "Staff", permissions: ["products.view", "stock.manage", "orders.view", "orders.manage"] },
  { name: "Viewer", permissions: ["products.view", "orders.view", "ads.view"] },
];

type Role = Pick<StoredRole, "isOwner" | "permissions">;

/** What a role allows now. A permission that no longer exists is ignored. */
export const allowedBy = (role: Role): Permission[] =>
  role.isOwner ? permissions : permissions.filter((p) => role.permissions.includes(p));

/** Whether `one` allows everything `other` does. Only an owner outranks an owner. */
export const covers = (one: Role, other: Role) =>
  one.isOwner || (!other.isOwner && allowedBy(other).every((p) => allowedBy(one).includes(p)));

