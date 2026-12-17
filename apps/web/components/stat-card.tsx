import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  brand: { card: "border-primary/20 from-accent", icon: "bg-primary/15 text-link" },
  plain: { card: "from-secondary", icon: "bg-foreground/8 text-foreground" },
  low: { card: "border-low/40 from-low-soft", icon: "bg-low/30 text-low-text" },
  out: { card: "border-destructive/20 from-out-soft", icon: "bg-destructive/10 text-destructive" },
};

/** A row of headline numbers that wraps on smaller screens. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <dl className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:flex">{children}</dl>;
}

export function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  children,
}: {
  icon: LucideIcon;
  tone: keyof typeof tones;
  label: string;
  value: ReactNode;
  /** A short line under the number. */
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl last:odd:col-span-2 lg:flex-1 border bg-card bg-linear-to-br to-card p-4 xl:flex-row xl:gap-4",
        tones[tone].card,
      )}
    >
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tones[tone].icon)}>
        <Icon className="size-6" strokeWidth={1.75} />
      </span>
      <div>
        <dt className="text-sm font-medium">{label}</dt>
        <dd>
          <span className="block text-xl leading-tight font-bold whitespace-nowrap tabular-nums sm:text-2xl">
            {value}
          </span>
          {children && <span className="mt-1 block text-[13px] text-muted-foreground">{children}</span>}
        </dd>
      </div>
    </div>
  );
}

/** How a number moved since the period before it. */
export function Change({ now, before, days }: { now: number; before: number; days: number }) {
  if (!before) return <>{now ? `None in the previous ${days} days` : "None in this period"}</>;
  const percent = ((now - before) / before) * 100;
  const Icon = percent > 0 ? TrendingUp : percent < 0 ? TrendingDown : Minus;
  return (
    <>
      <span
        className={cn("font-semibold whitespace-nowrap", percent > 0 && "text-link", percent < 0 && "text-destructive")}
      >
        <Icon aria-hidden className="mr-1 inline size-4" />
        {percent > 0 ? "+" : percent < 0 ? "−" : ""}
        {Math.abs(percent).toFixed(1)}%
      </span>{" "}
      vs. previous {days} days
    </>
  );
}
