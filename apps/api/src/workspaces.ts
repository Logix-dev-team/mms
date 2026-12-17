import type { Tx } from "./db/index.ts";
import { members, roles, workspaces } from "./db/schema.ts";
import { startingRoles } from "./permissions.ts";

/** Adds a workspace with its starting roles, owned by the user. */
export async function createWorkspace(tx: Tx, name: string, userId: string) {
  const [workspace] = await tx.insert(workspaces).values({ name }).returning();
  const workspaceId = workspace!.id;
  const added = await tx
    .insert(roles)
    .values(startingRoles.map((role) => ({ ...role, workspaceId })))
    .returning();
  await tx.insert(members).values({ workspaceId, userId, roleId: added.find((r) => r.isOwner)!.id });
  return workspace!;
}

/** Whether people can open an account, or another workspace, by themselves. */
export const signUpIsOpen = () => process.env.ALLOW_SIGNUP !== "false";
