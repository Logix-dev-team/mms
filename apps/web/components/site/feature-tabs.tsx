"use client";

import Link from "next/link";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type FeatureTab = { title: string; text: string; link: string; slug: string; detail: ReactNode };

/** The parts of Stoklix after the sale, one at a time: pick one and its close-up takes the place of the last. */
export function FeatureTabs({ tabs }: { tabs: FeatureTab[] }) {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = tabs[active];

  // Arrow keys move between tabs, as people expect of a tab list.
  const move = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[5fr_7fr] lg:gap-8">
      <div role="tablist" aria-label="Parts of Stoklix" aria-orientation="vertical" onKeyDown={move} className="flex min-w-0 flex-col gap-2">
        {tabs.map(({ title, text, slug }, i) => {
          const on = i === active;
          return (
            <button
              key={slug}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${slug}`}
              aria-selected={on}
              aria-controls={`panel-${slug}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              className={cn(
                "relative overflow-hidden rounded-2xl px-5 py-4 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-6 sm:py-5",
                on ? "bg-mist ring-1 ring-glass/[0.07]" : "hover:bg-night/[0.03]",
              )}
            >
              {/* The green edge marks the open one. */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-3 left-0 w-1 rounded-full bg-beam shadow-[0_0_14px_2px_rgb(255_106_19/0.6)] transition-transform duration-300 ease-out",
                  on ? "scale-y-100" : "scale-y-0",
                )}
              />
              <span className={cn("block font-display text-xl sm:text-2xl", !on && "text-night/55")}>{title}</span>
              <span
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                  on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <span className="overflow-hidden">
                  <span className="block pt-2 text-night/70">{text}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`panel-${tab.slug}`}
        aria-labelledby={`tab-${tab.slug}`}
        className="flex min-w-0 lg:min-h-[26rem] flex-col rounded-3xl bg-mist p-5 sm:p-8"
      >
        <div key={tab.slug} className="flex flex-1 flex-col animate-in fade-in slide-in-from-bottom-2 animation-duration-400 motion-reduce:animate-none">
          <div className="rounded-2xl bg-white p-4 shadow-[0_20px_50px_-35px_rgb(18_28_74/0.4)] sm:p-6">{tab.detail}</div>
          <Link
            href={`/features/${tab.slug}`}
            className="mt-auto inline-block pt-6 font-semibold text-night underline decoration-beam decoration-2 underline-offset-[6px] hover:decoration-night"
          >
            {tab.link}
          </Link>
        </div>
      </div>
    </div>
  );
}
