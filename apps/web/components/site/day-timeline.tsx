"use client";

import { Boxes, ClipboardList, PackageCheck, TrendingUp, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { motion, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useScrolled } from "./motion";

const day: { time: string; icon: LucideIcon; title: string; text: string; feature: string; link: string }[] = [
  {
    time: "9:00",
    icon: ClipboardList,
    title: "Orders come in",
    text: "Orders from Amazon, Shopify, WordPress and your website arrive every ten minutes, and their items leave stock. Noon orders you add yourself, in a few taps.",
    feature: "orders",
    link: "About orders",
  },
  {
    time: "11:30",
    icon: PackageCheck,
    title: "The warehouse packs",
    text: "Staff open the pending orders, pack them and mark them as shipped. They don't see costs or profit.",
    feature: "team",
    link: "About roles",
  },
  {
    time: "15:00",
    icon: Boxes,
    title: "A SKU runs low",
    text: "The portal shows what to restock. You send units from the warehouse, and the marketplace marks them as received.",
    feature: "inventory",
    link: "About inventory",
  },
  {
    time: "18:00",
    icon: TrendingUp,
    title: "You check the figures",
    text: "Revenue and profit are already up to date, because they come from the same orders. Add the day's ad results to see those too.",
    feature: "sales",
    link: "About sales and profit",
  },
];

/** A day with Stoklix, down a line that fills as the page scrolls; each moment lights up as the line reaches it. */
export function DayTimeline() {
  const still = useReducedMotion();
  const [ref, p] = useScrolled<HTMLOListElement>(["start 0.7", "end 0.6"]);
  const line = useTransform(p, (v) => (still ? 1 : v));
  const [lit, setLit] = useState(0);
  useMotionValueEvent(p, "change", (v) => setLit(day.filter((_, i) => v >= i / day.length).length));

  return (
    <ol ref={ref} className="relative mx-auto max-w-3xl">
      <span aria-hidden className="absolute top-2 bottom-2 left-[1.375rem] w-0.5 overflow-hidden rounded-full bg-glass/10 sm:left-[7.625rem]">
        <motion.span style={{ scaleY: line }} className="block size-full origin-top bg-gradient-to-b from-[#ff8a3d] to-beam" />
      </span>
      {day.map(({ time, icon: Icon, title, text, feature, link }, i) => {
        const on = still || i < lit;
        return (
          <li key={title} className="relative grid grid-cols-[2.75rem_1fr] gap-x-5 pb-10 last:pb-0 sm:grid-cols-[5rem_2.75rem_1fr]">
            <span className={cn("pt-2.5 text-right font-display text-lg tabular-nums transition-colors duration-500 max-sm:hidden", on ? "text-night" : "text-night/30")}>
              {time}
            </span>
            <span
              className={cn(
                "relative grid size-11 place-items-center rounded-full border transition-all duration-500",
                on
                  ? "border-beam/50 bg-[#2a160b] text-[#ff9a5c] shadow-[0_0_30px_-4px_rgb(255_106_19/0.6)]"
                  : "border-glass/10 bg-[#0b0d15] text-night/35",
              )}
            >
              <Icon aria-hidden className="size-5" />
            </span>
            <div
              className={cn(
                "rounded-2xl border p-5 transition-all duration-500 sm:p-6",
                on ? "border-glass/10 bg-gradient-to-b from-mist to-[#0a0c13] opacity-100" : "border-glass/[0.05] opacity-45",
              )}
            >
              <p className="text-[13px] font-semibold text-[#ff9a5c] tabular-nums sm:hidden">{time}</p>
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-night/65">{text}</p>
              <Link href={`/features/${feature}`} className="group mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold">
                {link}
                <span aria-hidden className="text-beam transition-transform duration-300 group-hover:translate-x-1">
                  →
                </span>
              </Link>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
