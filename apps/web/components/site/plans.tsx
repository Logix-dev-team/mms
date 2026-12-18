import Link from "next/link";
import { limits, plans } from "@/lib/plans";
import { cn } from "@/lib/utils";

const price = (n: number) => n.toLocaleString("en-GB");

/** The plans side by side. `brief` leaves out the limits, which the pricing page lists. */
export const Plans = ({ brief, pick }: { brief?: boolean; pick?: string }) => (
  <div className="grid overflow-hidden rounded-3xl border border-night/12 bg-white shadow-[0_20px_60px_-35px_rgb(18_28_74/0.35)] max-lg:divide-y lg:grid-cols-3 lg:divide-x divide-night/15">
    {plans.map(({ name, who, month, year, includes }) => (
      <section
        key={name}
        aria-label={name}
        aria-current={pick === name || undefined}
        className={cn(
          "relative flex flex-col p-6 transition-[background-color,box-shadow] duration-300 sm:p-8",
          pick === name && "bg-[linear-gradient(180deg,rgb(255_106_19/0.10),transparent_70%)] shadow-[inset_0_0_0_1px_rgb(255_106_19/0.7),0_0_60px_-15px_rgb(255_106_19/0.5)]",
        )}
      >
        {pick === name && (
          <span className="absolute top-5 right-5 rounded-full bg-beam px-2.5 py-0.5 text-[13px] font-semibold text-[#06070b] animate-in fade-in zoom-in-90 animation-duration-300 motion-reduce:animate-none sm:top-7 sm:right-7">
            Fits you
          </span>
        )}
        <h3 className="text-xl font-semibold">{name}</h3>
        <p className="mt-1 text-night/75">{who}</p>
        <p className="mt-6 flex items-baseline gap-1.5">
          <span className="text-lg font-medium">AED</span>
          <span className="font-display text-5xl tabular-nums">{price(month)}</span>
          <span className="text-night/75">a month</span>
        </p>
        <p className="mt-1.5 text-[15px] text-night/75">or AED {price(year)} a year</p>
        {brief ? (
          <p className="mt-5">Up to {includes.orders} orders a month and {includes.people} people.</p>
        ) : (
          <>
            <dl className="mt-6 mb-8 divide-y divide-night/10 border-t border-night/10 text-[15px]">
              {limits.map(({ key, label }) => (
                <div key={key} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-night/75">{label}</dt>
                  <dd className="text-right font-semibold tabular-nums">{includes[key]}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/contact"
              className={cn(
                "mt-auto inline-flex h-12 items-center justify-center rounded-full font-semibold",
                name === "Growth" ? "bg-night text-[#06070b] hover:bg-glass" : "border border-night/20 hover:border-night",
              )}
            >
              Ask for {name}
            </Link>
          </>
        )}
      </section>
    ))}
  </div>
);
