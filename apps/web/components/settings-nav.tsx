"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useCan } from "./me-provider";

const pages = [
  { href: "/portal/settings", label: "General" },
  { href: "/portal/settings/members", label: "Members" },
  { href: "/portal/settings/roles", label: "Roles & permissions" },
];

export function SettingsNav() {
  const pathname = usePathname();
  if (!useCan()("members.manage")) return null;
  return (
    <nav aria-label="Settings" className="mb-6 flex overflow-x-auto overflow-y-hidden border-b sm:gap-1">
      {pages.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn(
            "border-b-2 px-2.5 py-2.5 font-medium whitespace-nowrap sm:px-4",
            pathname === href
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
