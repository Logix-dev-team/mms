"use client";

import { Check } from "lucide-react";
import { useSeen } from "@/lib/use-seen";
import { cn } from "@/lib/utils";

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
/** How long each step takes to fill once the steps come into view. */
const PACE = 700;

/** The three steps, which tick off one after another as they come into view. */
export function SetupSteps() {
  const [ref, seen] = useSeen<HTMLOListElement>(0.4);
  return (
    <ol ref={ref} className="relative mt-10 grid gap-5 md:grid-cols-3">
      {/* The line through the numbers, filling from the first to the last. */}
      <span aria-hidden className="absolute top-[3.25rem] right-[16%] left-[16%] h-0.5 overflow-hidden rounded-full bg-night/10 max-md:hidden">
        <span
          className={cn(
            "block h-full origin-left bg-leaf transition-transform ease-in-out motion-reduce:transition-none",
            seen ? "scale-x-100" : "scale-x-0",
          )}
          style={{ transitionDuration: `${PACE * 2}ms`, transitionDelay: `${PACE / 2}ms` }}
        />
      </span>
      {steps.map(({ title, text }, i) => (
        <li key={title} className="relative rounded-3xl border border-glass/[0.07] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-8">
          <span
            className={cn(
              "relative grid size-10 place-items-center rounded-full font-display text-lg transition-colors duration-300 motion-reduce:transition-none",
              seen ? "bg-leaf text-night" : "bg-white text-night/60 ring-1 ring-night/15",
            )}
            style={{ transitionDelay: `${i * PACE}ms` }}
          >
            <span
              className={cn("transition-opacity duration-200", seen ? "opacity-0" : "opacity-100")}
              style={{ transitionDelay: `${i * PACE + 250}ms` }}
            >
              {i + 1}
            </span>
            <Check
              aria-hidden
              strokeWidth={3}
              className={cn(
                "absolute size-5 transition-[opacity,scale] duration-300 ease-out",
                seen ? "scale-100 opacity-100" : "scale-50 opacity-0",
              )}
              style={{ transitionDelay: `${i * PACE + 250}ms` }}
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
