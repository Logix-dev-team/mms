"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { plans } from "@/lib/plans";
import { useCount } from "@/lib/use-seen";
import { cn } from "@/lib/utils";

/** Where the slider can stop, closer together where most shops are. */
const stops = [50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000];
const ceiling = (name: string) => Number(plans.find((p) => p.name === name)!.includes.orders.replace(/,/g, ""));
const last = stops.length - 1;
const spot = (i: number) => (i / last) * 100;

/** The stretch of the slider each plan covers, from the stop after the last plan's ceiling to its own. */
const zones = [
  ...plans.map((p, n) => {
    const end = stops.indexOf(ceiling(p.name));
    const start = n === 0 ? 0 : stops.indexOf(ceiling(plans[n - 1].name));
    return { name: p.name, from: spot(start), to: spot(end) };
  }),
  { name: "More", from: spot(stops.indexOf(ceiling(plans[plans.length - 1].name))), to: 100 },
];

const ease = [0.16, 1, 0.3, 1] as const;
const aed = (n: number) => Math.round(n).toLocaleString("en-GB");

/**
 * Drag to how many orders you get in a month: the plan that fits lifts, with a light running round its edge, and every
 * plan shows how much of it those orders would use. Prices can be shown by the month or by the year.
 */
export function PlanPicker() {
  const still = useReducedMotion();
  const [at, setAt] = useState(5);
  const [yearly, setYearly] = useState(false);
  const orders = stops[at];
  const plan = plans.find((p) => orders <= ceiling(p.name));
  const price = useCount(plan ? (yearly ? plan.year : plan.month) : 0, true, 500);

  return (
    <div>
      <div className="mx-auto max-w-2xl rounded-3xl border border-glass/[0.08] bg-glass/[0.03] p-5 backdrop-blur-xl sm:p-7">
        <label htmlFor="orders" className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="font-semibold">How many orders do you get in a month?</span>
          <span className="font-display text-2xl tabular-nums">
            {orders > 10000 ? "More than 10,000" : `About ${orders.toLocaleString("en-GB")}`}
          </span>
        </label>

        {/* The slider is the real range input, invisible, over a track drawn with the plans on it. */}
        <div className="relative mt-5 h-8">
          <input
            id="orders"
            type="range"
            min={0}
            max={last}
            value={at}
            onChange={(e) => setAt(Number(e.target.value))}
            aria-valuetext={`${orders.toLocaleString("en-GB")} orders a month`}
            className="peer absolute inset-0 z-10 w-full cursor-pointer opacity-0"
          />
          <div aria-hidden className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full bg-glass/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#ff8a3d] to-beam"
              initial={false}
              animate={{ width: `${spot(at)}%` }}
              transition={still ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
            />
          </div>
          {/* Where one plan ends and the next begins. */}
          {zones.slice(0, -1).map((z) => (
            <span key={z.name} aria-hidden className="absolute top-1/2 h-3.5 w-px -translate-y-1/2 bg-glass/25" style={{ left: `${z.to}%` }} />
          ))}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute top-1/2 grid size-6 -translate-1/2 place-items-center rounded-full bg-[#f4f5fa] shadow-[0_0_0_6px_rgb(255_106_19/0.18),0_0_24px_rgb(255_106_19/0.7)] ring-beam peer-focus-visible:ring-2"
            initial={false}
            animate={{ left: `${spot(at)}%` }}
            transition={still ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
          >
            <span className="size-2 rounded-full bg-beam" />
          </motion.span>
        </div>
        {/* The plans along the slider, the one that fits lit. */}
        <div aria-hidden className="relative mt-2 h-5 text-[12px] font-semibold tracking-wide uppercase sm:text-[13px]">
          {zones.map((z) => (
            <span
              key={z.name}
              className={cn(
                "absolute -translate-x-1/2 transition-colors duration-300",
                (plan?.name ?? "More") === z.name ? "text-[#ff9a5c]" : "text-night/35",
              )}
              style={{ left: `${(z.from + z.to) / 2}%` }}
            >
              {z.name}
            </span>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-glass/[0.07] pt-5">
          <p aria-live="polite" className="text-night/75">
            {plan ? (
              <>
                <span className="font-semibold text-night">{plan.name}</span> fits, at{" "}
                <span className="font-semibold text-night tabular-nums">AED {aed(price)}</span> {yearly ? "a year" : "a month"}.
              </>
            ) : (
              <>
                That&apos;s more than our plans cover.{" "}
                <Link href="/contact" className="font-semibold text-night underline underline-offset-4">
                  Talk to us
                </Link>{" "}
                about a price.
              </>
            )}
          </p>
          <Period yearly={yearly} onChange={setYearly} />
        </div>
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-3 lg:gap-5">
        {plans.map((p) => (
          <PlanCard key={p.name} plan={p} orders={orders} yearly={yearly} picked={plan?.name === p.name} />
        ))}
      </div>
    </div>
  );
}

/** Monthly or yearly prices. A year costs ten months, so it says two months free. */
function Period({ yearly, onChange }: { yearly: boolean; onChange: (y: boolean) => void }) {
  return (
    <div role="group" aria-label="Show prices" className="flex rounded-full border border-glass/10 bg-glass/[0.03] p-1 text-[14px] font-semibold">
      {[false, true].map((y) => (
        <button
          key={String(y)}
          type="button"
          aria-pressed={yearly === y}
          onClick={() => onChange(y)}
          className={cn("relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors", yearly === y ? "text-[#06070b]" : "text-night/65 hover:text-night")}
        >
          {yearly === y && <motion.span layoutId="period" className="absolute inset-0 rounded-full bg-[#f4f5fa]" transition={{ duration: 0.35, ease }} />}
          <span className="relative">{y ? "Yearly" : "Monthly"}</span>
          {y && (
            <span className={cn("relative rounded-full px-1.5 py-px text-[11px]", yearly ? "bg-beam text-[#06070b]" : "bg-beam/15 text-[#ff9a5c]")}>
              2 months free
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function PlanCard({ plan, orders, yearly, picked }: { plan: (typeof plans)[number]; orders: number; yearly: boolean; picked: boolean }) {
  const still = useReducedMotion();
  const cap = ceiling(plan.name);
  const over = orders > cap;
  const used = Math.min(1, orders / cap);
  const shown = useCount(yearly ? plan.year : plan.month, true, 450);

  return (
    <motion.section
      aria-label={plan.name}
      aria-current={picked || undefined}
      initial={false}
      animate={{ y: picked && !still ? -10 : 0, opacity: over ? 0.5 : 1 }}
      transition={{ duration: 0.5, ease }}
      className={cn(
        "relative isolate flex flex-col rounded-[1.6rem] p-6 sm:p-8",
        picked ? "shadow-[0_30px_80px_-30px_rgb(255_106_19/0.55)]" : "border border-glass/[0.08]",
      )}
    >
      {/* The fitting plan's edge: a light that runs round it, and moves to the next plan as the slider does. */}
      {picked && (
        <motion.span
          layoutId="planEdge"
          aria-hidden
          className="pointer-events-none absolute -inset-px -z-10 overflow-hidden rounded-[1.6rem] bg-beam/40"
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          <span className="absolute top-1/2 left-1/2 aspect-square w-[250%] -translate-1/2 bg-[conic-gradient(from_0deg,transparent_0deg,#ffb27a_50deg,#ff6a13_90deg,transparent_140deg,transparent_180deg,#ffb27a_230deg,#ff6a13_270deg,transparent_320deg)] motion-safe:animate-[spin_5s_linear_infinite]" />
        </motion.span>
      )}
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10 rounded-[1.6rem] bg-gradient-to-b from-mist to-[#0a0c13]",
          picked && "inset-px rounded-[calc(1.6rem-1px)] bg-[linear-gradient(180deg,#22140c,#0b0d15_65%)]",
        )}
      />

      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl font-semibold">{plan.name}</h3>
        <AnimatePresence>
          {picked && (
            <motion.span
              initial={{ opacity: 0, scale: 0.6, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
              transition={{ type: "spring", stiffness: 500, damping: 26 }}
              className="rounded-full bg-beam px-2.5 py-0.5 text-[13px] font-semibold text-[#06070b]"
            >
              Fits you
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-1 text-night/70">{plan.who}</p>

      <p className="mt-6 flex items-baseline gap-1.5">
        <span className="text-lg font-medium">AED</span>
        <span className="font-display text-5xl tabular-nums">{aed(shown)}</span>
        <span className="text-night/70">{yearly ? "a year" : "a month"}</span>
      </p>
      <p className="mt-1.5 text-[15px] text-night/60">
        {yearly ? `AED ${aed(plan.year / 12)} a month, paid once a year` : `or AED ${aed(plan.year)} a year`}
      </p>

      {/* How much of the plan the chosen number of orders would use. */}
      <div className="mt-6">
        <div className="flex justify-between gap-3 text-[13px]">
          <span className={over ? "font-semibold text-[#ff7a66]" : "text-night/60"}>
            {over ? "Not enough for your orders" : `Your orders use ${Math.max(1, Math.round(used * 100))}%`}
          </span>
          <span className="text-night/50 tabular-nums">up to {plan.includes.orders}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-glass/[0.08]">
          <motion.div
            className={cn("h-full rounded-full", over ? "bg-[#ff7a66]" : picked ? "bg-gradient-to-r from-[#ff8a3d] to-beam" : "bg-glass/35")}
            initial={false}
            animate={{ width: `${Math.max(2, used * 100)}%` }}
            transition={still ? { duration: 0 } : { duration: 0.5, ease }}
          />
        </div>
      </div>
      <p className="mt-5 text-[15px] text-night/80">
        Up to {plan.includes.orders} orders a month and {plan.includes.people} people.
      </p>
    </motion.section>
  );
}
