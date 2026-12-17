"use client";

import { createContext, use, type ReactNode } from "react";
import type { Permission, SignedIn } from "@/lib/types";

const MeContext = createContext<SignedIn | null>(null);

export function MeProvider({ me, children }: { me: SignedIn; children: ReactNode }) {
  return <MeContext value={me}>{children}</MeContext>;
}

/** Who is signed in, their workspace, and what they may do in it. */
export function useMe() {
  const me = use(MeContext);
  if (!me) throw new Error("useMe needs a MeProvider above it.");
  return me;
}

/** What new items start with. */
export const useSettings = () => useMe().workspace;

/** Hides what the user can't do. The API turns it down as well, so this is only to keep things clear. */
export function useCan() {
  const { permissions } = useMe();
  return (permission: Permission) => permissions.includes(permission);
}

export function Can({ do: permission, children }: { do: Permission; children: ReactNode }) {
  return useCan()(permission) ? children : null;
}
