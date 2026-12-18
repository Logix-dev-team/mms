"use client";

import Link from "next/link";
import { useState } from "react";
import { plans } from "@/lib/plans";
import { useCount } from "@/lib/use-seen";
import { Plans } from "./plans";

/** Where the slider can stop, closer together where most shops are. */
const stops = [50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000];
const ceiling = (name: string) => Number(plans.find((p) => p.name === name)!.includes.orders.replace(/,/g, ""));

/** Drag to how many orders you get in a month, and the plan that fits lights up with its price. */
export function PlanPicker() {
  const [at, setAt] = useState(5);
  const orders = stops[at];
  const plan = plans.find((p) => orders <= ceiling(p.name));
  const price = useCount(plan?.month ?? 0, true, 500);
  return (
    <div>
      <div className="mx-auto max-w-2xl rounded-3xl border border-glass/[0.08] bg-glass/[0.03] p-5 backdrop-blur-xl sm:p-7">
        <label htmlFor="orders" className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="font-semibold">How many orders do you get in a month?</span>
          <span className="font-display text-2xl tabular-nums">
            {orders > 10000 ? "More than 10,000" : `About ${orders.toLocaleString("en-GB")}`}
          </span>
        </label>
        <input
          id="orders"
          type="range"
          min={0}
          max={stops.length - 1}
          value={at}
          onChange={(e) => setAt(Number(e.target.value))}
          aria-valuetext={`${orders.toLocaleString("en-GB")} orders a month`}
          className="mt-4 h-2 w-full cursor-pointer accent-[#ff6a13]"
        />
        <p aria-live="polite" className="mt-4 text-night/75">
          {plan ? (
            <>
              <span className="font-semibold text-night">{plan.name}</span> fits, at{" "}
              <span className="font-semibold text-night tabular-nums">AED {Math.round(price)}</span> a month.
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
      </div>
      <div className="mt-8">
        <Plans brief pick={plan?.name} />
      </div>
    </div>
  );
}
