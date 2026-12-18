"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The links of the header, on a phone. */
export const MobileMenu = ({ pages }: { pages: { href: string; label: string }[] }) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      aria-label="Menu"
      className="grid size-10 shrink-0 place-items-center rounded-full border border-night/20 bg-white focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
    >
      <Menu aria-hidden className="size-5" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
      {pages.map(({ href, label }) => (
        <DropdownMenuItem key={href} asChild className="px-3 py-2.5 text-base">
          <Link href={href}>{label}</Link>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
