"use client";

import { imageSrc } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "./logo";
import { useMe } from "./me-provider";

/** The workspace's own logo, or ours with its name until it has one. */
export function WorkspaceBrand({ className }: { className?: string }) {
  const { workspace } = useMe();
  if (!workspace.logo) {
    return (
      <span className={cn("block w-44", className)}>
        <Logo className="h-6 text-night" />
        <span className="mt-0.5 block truncate text-[12.5px] leading-tight font-semibold text-muted-foreground">
          {workspace.name}
        </span>
      </span>
    );
  }
  return (
    // Uploads come from the API, which next/image can't reach with the visitor's sign-in.
    <img
      src={imageSrc(workspace.logo)}
      alt={workspace.name}
      className={cn("h-11 w-auto max-w-48 object-contain object-left", className)}
    />
  );
}

/** The same, for where there is only room for a square. A wide logo shows its left end, where the symbol usually is. */
export function WorkspaceIcon({ className }: { className?: string }) {
  const { workspace } = useMe();
  return workspace.logo ? (
    <img src={imageSrc(workspace.logo)} alt="" className={cn("rounded-md object-cover object-left", className)} />
  ) : (
    <LogoMark className={cn("text-night", className)} />
  );
}
