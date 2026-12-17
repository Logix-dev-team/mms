import Link from "next/link";
import { limits, plans } from "@/lib/plans";
import { cn } from "@/lib/utils";

const price = (n: number) => n.toLocaleString("en-GB");

/** The plans side by side. `brief` leaves out the limits, which the pricing page lists. */
export const Plans = ({ brief }: { brief?: boolean }) => (
  <div className="grid overflow-hidden rounded-2xl border border-night/15 bg-white max-lg:divide-y lg:grid-cols-3 lg:divide-x divide-night/15">
    {plans.map(({ name, who, month, year, includes }) => (
      <section key={name} aria-label={name} className="flex flex-col p-6 sm:p-8">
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
                "mt-auto inline-flex h-12 items-center justify-center rounded-lg font-semibold",
                name === "Growth" ? "bg-night text-white hover:bg-night/85" : "border border-night/25 hover:border-night hover:bg-mist",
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
