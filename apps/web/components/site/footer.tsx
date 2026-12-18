"use client";

import { ArrowUp, ArrowUpRight, MessageCircle } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Wordmark } from "@/components/logo";
import { contact, features } from "@/lib/site";

type Column = { title: string; links: { href: string; label: string; soon?: boolean }[] };

const columns: Column[] = [
  {
    title: "Product",
    links: features.filter((f) => !f.soon).map(({ slug, label }) => ({ href: `/features/${slug}`, label })),
  },
  {
    title: "Coming soon",
    links: features.filter((f) => f.soon).map(({ slug, label }) => ({ href: `/features/${slug}`, label, soon: true })),
  },
  {
    title: "Company",
    links: [
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/questions", label: "FAQs" },
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

/** The foot of every page: ways to reach us, every page, and the name, large, lit where the pointer is. */
export function SiteFooter() {
  const still = useReducedMotion();
  return (
    <footer className="relative isolate overflow-hidden border-t border-glass/[0.06] bg-[#050609]">
      {/* A line of light along the top edge. */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-beam/60 to-transparent" />
      <div aria-hidden className="absolute -top-40 left-1/2 -z-10 h-80 w-[60rem] max-w-full -translate-x-1/2 rounded-full bg-beam/[0.07] blur-[100px]" />

      <div className="mx-auto max-w-7xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[1.1fr_2fr]">
          <div>
            <p className="max-w-xs text-[15px] leading-relaxed text-night/60">
              Stock, orders and profit from every place you sell, in one place. Made in Dubai for marketplace sellers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={contact.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex h-11 items-center gap-2 rounded-full border border-glass/10 bg-glass/[0.04] px-4 text-[15px] font-semibold transition hover:border-[#25d366]/50 hover:bg-[#25d366]/10"
              >
                <MessageCircle aria-hidden className="size-4.5 text-[#25d366]" />
                Chat on WhatsApp
              </a>
              <Link
                href="/contact"
                className="group inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-night/70 transition hover:text-night"
              >
                Contact us
                <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4">
            {columns.map(({ title, links }) => (
              <nav key={title} aria-label={title}>
                <p className="text-[13px] font-medium tracking-[0.12em] text-night/40 uppercase">{title}</p>
                <ul className="mt-5 space-y-3 text-[15px]">
                  {links.map(({ href, label, soon }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="group inline-flex items-center gap-2 text-night/70 transition-colors hover:text-night"
                      >
                        {soon && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-beam shadow-[0_0_8px_rgb(255_106_19/0.9)]" />}
                        <span className="relative">
                          {label}
                          <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-current transition-transform duration-300 group-hover:scale-x-100" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-glass/[0.06] py-6 text-[13px] text-night/45">
          <p>© {new Date().getFullYear()} Logix Contact, Dubai, UAE</p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" })}
            className="group inline-flex items-center gap-2 font-medium text-night/60 transition-colors hover:text-night"
          >
            Back to top
            <span className="grid size-7 place-items-center rounded-full border border-glass/10 transition group-hover:-translate-y-0.5 group-hover:border-beam/50">
              <ArrowUp aria-hidden className="size-3.5" />
            </span>
          </button>
        </div>
      </div>

      {/* The name across the whole width, rising in, with an orange light that follows the pointer. */}
      <motion.div
        aria-hidden
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
          e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
        }}
        initial={still ? false : { opacity: 0, y: 80 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        className="group/name relative mx-auto -mb-[min(8.5vw,9.5rem)] max-w-[110rem] px-4 select-none"
      >
        <Wordmark className="h-auto w-full text-glass/[0.08]" />
        <div
          className="absolute inset-0 px-4 opacity-0 transition-opacity duration-500 group-hover/name:opacity-100"
          style={{
            maskImage: "radial-gradient(260px circle at var(--x, 50%) var(--y, 50%), #000, transparent 70%)",
            WebkitMaskImage: "radial-gradient(260px circle at var(--x, 50%) var(--y, 50%), #000, transparent 70%)",
          }}
        >
          <Wordmark className="h-auto w-full text-beam" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-b from-transparent to-[#050609] to-60%" />
      </motion.div>
    </footer>
  );
}
