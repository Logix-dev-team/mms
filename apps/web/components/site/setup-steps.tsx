"use client";

import { Check } from "lucide-react";
import { motion, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useScrolled } from "./motion";

const steps = [
  {
    title: "Create your workspace",
    text: "Add your business name and logo. Your team sees your brand at the top, not ours.",
  },
  {
    title: "Add where you sell",
    text: "Connect your stores, or set up each marketplace and warehouse with your products, prices and opening stock.",
  },
  {
    title: "Invite your team",
    text: "Send each person a link with the right role. They choose a password and start working.",
  },
];
/** The three steps. The line through them fills as the page scrolls, and each step ticks off as the line reaches it. */
export function SetupSteps() {
  const still = useReducedMotion();
  const [ref, p] = useScrolled<HTMLOListElement>(["start 0.85", "end 0.6"]);
  const line = useTransform(p, (v) => (still ? 1 : v));
  const [ticked, setTicked] = useState(0);
  useMotionValueEvent(p, "change", (v) => setTicked(steps.filter((_, i) => v >= i / 2.4 + 0.05).length));
  const done = (i: number) => still || i < ticked;
  return (
    <ol ref={ref} className="relative mt-10 grid gap-5 md:grid-cols-3">
      {/* The line through the numbers, filling from the first to the last. */}
      <span aria-hidden className="absolute top-[3.25rem] right-[16%] left-[16%] h-0.5 overflow-hidden rounded-full bg-night/10 max-md:hidden">
        <motion.span style={{ scaleX: line }} className="block h-full origin-left bg-leaf" />
      </span>
      {/* On a phone the steps are stacked, so the line runs down beside them. */}
      <span aria-hidden className="absolute top-8 bottom-8 left-[2.75rem] w-0.5 overflow-hidden rounded-full bg-night/10 sm:left-[3.25rem] md:hidden">
        <motion.span style={{ scaleY: line }} className="block size-full origin-top bg-leaf" />
      </span>
      {steps.map(({ title, text }, i) => (
        <li key={title} className="relative rounded-3xl border border-glass/[0.07] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-8">
          <span
            className={cn(
              "relative grid size-10 place-items-center rounded-full font-display text-lg transition-colors duration-300 motion-reduce:transition-none",
              done(i) ? "bg-leaf text-night" : "bg-white text-night/60 ring-1 ring-night/15",
            )}
          >
            <span
              className={cn("transition-opacity duration-200", done(i) ? "opacity-0" : "opacity-100")}
            >
              {i + 1}
            </span>
            <Check
              aria-hidden
              strokeWidth={3}
              className={cn(
                "absolute size-5 transition-[opacity,scale] duration-300 ease-out",
                done(i) ? "scale-100 opacity-100" : "scale-50 opacity-0",
              )}
            />
            <span className="sr-only">Step {i + 1}</span>
          </span>
          <h3 className="mt-6 font-display text-2xl">{title}</h3>
          <p className="mt-2 max-w-md text-night/70">{text}</p>
        </li>
      ))}
    </ol>
  );
}
