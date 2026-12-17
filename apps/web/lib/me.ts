import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { get } from "./server-api";
import type { Me, Permission, SignedIn } from "./types";

/** Asked once per page, however many parts need it. Someone without a workspace is sent to open one. */
export const getMe = cache(async (): Promise<SignedIn> => {
  const { workspace, role, ...me } = await get<Me>("/me");
  if (!workspace || !role) redirect("/portal/start");
  return { ...me, workspace, role };
});

export const can = async (permission: Permission) => (await getMe()).permissions.includes(permission);

/** For pages with a form, which would otherwise only fail when it is sent. */
export async function requirePermission(permission: Permission) {
  if (!(await can(permission))) redirect("/portal/no-access");
}
