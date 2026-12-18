"use client";

import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const roles = ["Owner", "Staff", "Viewer"] as const;
type Role = (typeof roles)[number];

const rows: { label: string; value: string; seenBy: readonly Role[] }[] = [
  { label: "In stock", value: "412", seenBy: roles },
  { label: "Selling price", value: "AED 349.00", seenBy: roles },
  { label: "Unit cost", value: "AED 178.00", seenBy: ["Owner"] },
  { label: "Margin", value: "49%", seenBy: ["Owner"] },
  { label: "Revenue, 30 days", value: "AED 14,658", seenBy: ["Owner"] },
];
const actions: { label: string; for: readonly Role[] }[] = [
  { label: "Update stock", for: ["Owner", "Staff"] },
  { label: "Edit price", for: ["Owner"] },
];

/** The same product as different people see it. */
export function RolePreview() {
  const [role, setRole] = useState<Role>("Staff");
  const shown = actions.filter((a) => a.for.includes(role));
  return (
    <div className="rounded-2xl bg-white p-5 shadow-[0_20px_50px_-30px_rgb(18_28_74/0.4)] sm:p-7">
      <div role="group" aria-label="See it as" className="flex gap-1 rounded-full bg-mist p-1">
        {roles.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={r === role}
            onClick={() => setRole(r)}
            className={cn(
              "flex-1 rounded-full py-2 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-ring",
              r === role ? "bg-night text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {r}
          </button>
        ))}
      </div>
      <p className="mt-6 text-lg font-semibold">Linen Duvet Cover, Sand</p>
      <dl className="mt-2 divide-y">
        {rows.map(({ label, value, seenBy }) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            {/* Both stay in place and cross-fade, so switching roles shows a figure being hidden, not a jump. */}
            <dd className="relative font-semibold tabular-nums">
              <span
                aria-hidden={!seenBy.includes(role)}
                className={cn(
                  "block transition-[opacity,filter] duration-300 motion-reduce:transition-none",
                  seenBy.includes(role) ? "opacity-100 blur-0" : "opacity-0 blur-sm",
                )}
              >
                {value}
              </span>
              <span
                aria-hidden={seenBy.includes(role)}
                className={cn(
                  "absolute inset-y-0 right-0 flex items-center gap-1.5 text-[15px] font-medium whitespace-nowrap text-muted-foreground transition-[opacity,translate] duration-300 motion-reduce:transition-none",
                  seenBy.includes(role) ? "translate-x-2 opacity-0" : "translate-x-0 opacity-100",
                )}
              >
                <LockKeyhole aria-hidden className="size-4" /> Not shown
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex min-h-9 flex-wrap items-center gap-2 text-[15px]">
        {actions.map((a) => (
          <span
            key={a.label}
            aria-hidden={!a.for.includes(role)}
            className={cn(
              "overflow-hidden rounded-full border font-medium whitespace-nowrap transition-all duration-300 ease-out motion-reduce:transition-none",
              a.for.includes(role)
                ? "max-w-40 scale-100 border-night/20 px-3.5 py-1.5 opacity-100"
                : "-mr-2 max-w-0 scale-75 border-transparent px-0 py-1.5 opacity-0",
            )}
          >
            {a.label}
          </span>
        ))}
        {!shown.length && (
          <span className="text-muted-foreground animate-in fade-in animation-duration-300 motion-reduce:animate-none">
            Can look, but not change anything.
          </span>
        )}
      </p>
    </div>
  );
}
