"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** True on the page itself and on the pages under it, so a feature's page keeps Features lit. */
export const isHere = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/**
 * The header's links. The page you are on sits on a soft pill with an orange dot under it, and the pill slides
 * across to the next page as you move between them.
 */
export function NavLinks({ pages }: { pages: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="mr-2 flex items-center gap-1 max-lg:hidden">
      {pages.map(({ href, label }) => {
        const here = isHere(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={here ? "page" : undefined}
            className={cn(
              "relative rounded-full px-3.5 py-2 transition-colors duration-300",
              here ? "text-night" : "text-night/65 hover:bg-glass/[0.04] hover:text-night",
            )}
          >
            {here && (
              <motion.span
                layoutId="navHere"
                aria-hidden
                className="absolute inset-0 rounded-full border border-glass/10 bg-glass/[0.07] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
              >
                <span className="absolute -bottom-px left-1/2 h-px w-6 -translate-x-1/2 bg-gradient-to-r from-transparent via-beam to-transparent" />
              </motion.span>
            )}
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
