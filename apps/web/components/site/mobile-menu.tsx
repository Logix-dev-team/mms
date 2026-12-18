"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isHere } from "./nav-links";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The links of the header, on a phone. */
export function MobileMenu({ pages }: { pages: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu"
        className="grid size-10 shrink-0 place-items-center rounded-full border border-night/20 bg-white focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {pages.map(({ href, label }) => (
          <DropdownMenuItem key={href} asChild className={cn("px-3 py-2.5 text-base", isHere(path, href) && "bg-accent font-semibold")}>
            <Link href={href} aria-current={isHere(path, href) ? "page" : undefined}>
              {isHere(path, href) && <span aria-hidden className="size-1.5 rounded-full bg-beam" />}
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
