"use client";

import { LogOut, Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { send } from "@/lib/client-api";
import { useMe } from "./me-provider";
import { UserAvatar } from "./user-avatar";

export function UserMenu() {
  const { user, role, workspace, workspaces, canAddWorkspace } = useMe();

  async function goTo(id: string) {
    if (id === workspace.id) return;
    try {
      await send("POST", "/workspace/switch", { id });
      // A full page load at the start, as this page may not exist in the other workspace.
      window.location.assign("/portal");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't switch workspace.");
    }
  }
  async function signOut() {
    try {
      await send("POST", "/auth/logout");
      // A full page load, so nothing of this account stays in memory.
      window.location.assign("/portal/login");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't sign out.");
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={`Account: ${user.name}`}>
          <UserAvatar name={user.name} avatar={user.avatar} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-semibold text-foreground">{user.name}</span>
          <span className="block truncate text-sm text-muted-foreground">{user.email}</span>
          <span className="mt-1 block truncate text-[13px] text-muted-foreground">
            {role.name} in {workspace.name}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(workspaces.length > 1 || canAddWorkspace) && (
          <>
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            {workspaces.length > 1 && (
              <DropdownMenuRadioGroup value={workspace.id} onValueChange={goTo}>
                {workspaces.map((w) => (
                  <DropdownMenuRadioItem key={w.id} value={w.id}>
                    <span className="truncate">{w.name}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            )}
            {canAddWorkspace && (
              <DropdownMenuItem asChild>
                <Link href="/portal/start">
                  <Plus /> New workspace
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem asChild>
          <Link href="/portal/profile">
            <UserRound /> Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={signOut}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
