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
    <div className="rounded-xl border border-night/15 bg-white p-5 sm:p-7">
      <div role="group" aria-label="See it as" className="flex gap-1 rounded-md bg-mist p-1">
        {roles.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={r === role}
            onClick={() => setRole(r)}
            className={cn(
              "flex-1 rounded-[5px] py-2 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-ring",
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
            <dd className="font-semibold tabular-nums">
              {seenBy.includes(role) ? (
                value
              ) : (
                <span className="flex items-center gap-1.5 text-[15px] font-medium text-muted-foreground">
                  <LockKeyhole aria-hidden className="size-4" /> Not shown
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex min-h-9 flex-wrap items-center gap-2 text-[15px]">
        {shown.map((a) => (
          <span key={a.label} className="rounded-md border border-night/25 px-3.5 py-1.5 font-medium">
            {a.label}
          </span>
        ))}
        {!shown.length && <span className="text-muted-foreground">Can look, but not change anything.</span>}
      </p>
    </div>
  );
}
