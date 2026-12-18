import { Check } from "lucide-react";
import { inEveryPlan, limits, plans } from "@/lib/plans";
import { contact } from "@/lib/site";
import { cn } from "@/lib/utils";

const price = (n: number) => n.toLocaleString("en-GB");
const ask = (name: string) =>
  `${contact.whatsapp}?text=${encodeURIComponent(`Hi, I'd like to ask about the ${name} plan of Stoklix.`)}`;

/**
 * The plans side by side, limit by limit, then what every plan has. A phone gets a card per plan instead.
 */
export function ComparePlans() {
  return (
    <>
      <PlanStack />
      <div className="overflow-hidden rounded-[1.6rem] max-md:hidden border border-glass/[0.08] bg-gradient-to-b from-mist to-[#0a0c13]">
      <div className="overflow-x-auto [scrollbar-width:thin]">
        <table className="w-full min-w-[40rem] border-collapse text-left text-[15px]">
          <caption className="sr-only">The plans compared</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-[34%] bg-[#0f111b] p-5 align-bottom text-[13px] font-medium text-night/50 sm:p-6">
                Monthly prices in AED
              </th>
              {plans.map(({ name, month, year }) => (
                <th key={name} scope="col" className={cn("p-5 align-bottom font-normal sm:p-6", name === "Growth" && "bg-beam/[0.06]")}>
                  <span className="block text-lg font-semibold">{name}</span>
                  <span className="mt-1 block">
                    <span className="font-display text-3xl tabular-nums">{price(month)}</span>
                    <span className="text-night/55"> a month</span>
                  </span>
                  <span className="block text-[13px] text-night/50">or {price(year)} a year</span>
                  <a
                    href={ask(name)}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      "mt-4 inline-flex h-10 items-center justify-center rounded-full px-4 text-[14px] font-semibold transition",
                      name === "Growth" ? "bg-[#f4f5fa] text-[#06070b] hover:bg-white" : "border border-glass/15 hover:border-glass/35",
                    )}
                  >
                    Ask for {name}
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {limits.map(({ key, label }) => (
              <tr key={key} className="border-t border-glass/[0.07]">
                <th scope="row" className="sticky left-0 z-10 bg-[#0d0f18] px-5 py-4 font-normal text-night/70 sm:px-6">
                  {label}
                </th>
                {plans.map((p) => (
                  <td key={p.name} className={cn("px-5 py-4 font-semibold tabular-nums sm:px-6", p.name === "Growth" && "bg-beam/[0.06]")}>
                    {p.includes[key]}
                  </td>
                ))}
              </tr>
            ))}
            {inEveryPlan.map((text) => (
              <tr key={text} className="border-t border-glass/[0.07]">
                <th scope="row" className="sticky left-0 z-10 bg-[#0c0e16] px-5 py-4 font-normal text-night/70 sm:px-6">
                  {text}
                </th>
                {plans.map((p) => (
                  <td key={p.name} className={cn("px-5 py-4", p.name === "Growth" && "bg-beam/[0.06]")}>
                    <Check aria-label="Included" className="size-5 text-leaf" strokeWidth={2.5} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    </>
  );
}

/** On a phone: one card per plan with its limits, then what every plan has, once. */
function PlanStack() {
  return (
    <div className="space-y-4 md:hidden">
      {plans.map(({ name, month, year, who, includes }) => (
        <section
          key={name}
          aria-label={name}
          className={cn(
            "rounded-[1.6rem] border bg-gradient-to-b from-mist to-[#0a0c13] p-6",
            name === "Growth" ? "border-beam/40" : "border-glass/[0.08]",
          )}
        >
          <h3 className="text-xl font-semibold">{name}</h3>
          <p className="mt-1 text-[15px] text-night/60">{who}</p>
          <p className="mt-4">
            <span className="text-night/60">AED </span>
            <span className="font-display text-4xl tabular-nums">{price(month)}</span>
            <span className="text-night/60"> a month</span>
          </p>
          <p className="text-[14px] text-night/50">or AED {price(year)} a year</p>
          <dl className="mt-5 divide-y divide-glass/[0.07] border-y border-glass/[0.07] text-[15px]">
            {limits.map(({ key, label }) => (
              <div key={key} className="flex justify-between gap-4 py-2.5">
                <dt className="text-night/65">{label}</dt>
                <dd className="text-right font-semibold tabular-nums">{includes[key]}</dd>
              </div>
            ))}
          </dl>
          <a
            href={ask(name)}
            target="_blank"
            rel="noreferrer"
            className={cn(
              "mt-5 flex h-12 items-center justify-center rounded-full font-semibold transition",
              name === "Growth" ? "bg-[#f4f5fa] text-[#06070b]" : "border border-glass/15",
            )}
          >
            Ask for {name}
          </a>
        </section>
      ))}
      <div className="rounded-[1.6rem] border border-glass/[0.08] bg-glass/[0.02] p-6">
        <h3 className="font-semibold">In every plan</h3>
        <ul className="mt-4 grid gap-2.5 text-[15px]">
          {inEveryPlan.map((text) => (
            <li key={text} className="flex items-center gap-2.5">
              <Check aria-hidden className="size-4.5 text-leaf" strokeWidth={2.5} /> {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
