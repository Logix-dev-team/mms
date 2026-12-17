import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { ReactNode } from "react";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChannelLogo } from "./channel";

/** A row of headline numbers with a hairline between them. It wraps on smaller screens. */
export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <dl className="mb-6 flex flex-wrap gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border">{children}</dl>
  );
}

export function StatCard({
  channel,
  label,
  value,
  children,
}: {
  /** Shows the logo of the marketplace that the number is about. */
  channel?: Channel;
  label: string;
  value: ReactNode;
  /** A short line under the number. */
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0 flex-1 basis-[40%] bg-card px-4 py-4 sm:px-5 lg:basis-40">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {channel && <ChannelLogo channel={channel} className="size-4" />} {label}
      </dt>
      <dd className="mt-1.5">
        <span className="block text-[1.375rem] leading-tight font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl">
          {value}
        </span>
        {children && <span className="mt-1.5 block text-[13px] text-muted-foreground">{children}</span>}
      </dd>
    </div>
  );
}

/**
 * How a number moved since the period before it. Set `upIsBad` for a number that should stay low, and
 * `brief` when a card beside it already says what it is compared with.
 */
export function Change({
  now,
  before,
  days,
  upIsBad = false,
  brief = false,
}: {
  now: number;
  before: number;
  days: number;
  upIsBad?: boolean;
  brief?: boolean;
}) {
  if (!before) return <>{now ? `None in the previous ${days} days` : "None in this period"}</>;
  return (
    <>
      <Percent now={now} before={before} upIsBad={upIsBad} />
      <span className={brief ? "sr-only" : undefined}> vs. previous {days} days</span>
    </>
  );
}

/** The change from `before`, which can't be 0, to `now`. */
export function Percent({ now, before, upIsBad = false }: { now: number; before: number; upIsBad?: boolean }) {
  const percent = ((now - before) / before) * 100;
  const Icon = percent > 0 ? ArrowUp : percent < 0 ? ArrowDown : Minus;
  return (
    <span
      className={cn(
        "font-medium whitespace-nowrap",
        percent !== 0 && (percent > 0 === upIsBad ? "text-destructive" : "text-ok"),
      )}
    >
      <Icon aria-hidden className="mr-0.5 inline size-[0.85em] align-[-0.1em]" />
      {percent > 0 ? "+" : percent < 0 ? "−" : ""}
      {Math.abs(percent).toFixed(1)}%
    </span>
  );
}

/** How a percentage moved, in percentage points. Nothing to compare when either is missing. */
export function PointsChange({
  now,
  before,
  days,
  upIsBad = false,
  brief = false,
}: {
  now?: number;
  before?: number;
  days: number;
  upIsBad?: boolean;
  brief?: boolean;
}) {
  if (now === undefined || before === undefined) return <>Nothing to compare with yet</>;
  const points = +((now - before) * 100).toFixed(1);
  const Icon = points > 0 ? ArrowUp : points < 0 ? ArrowDown : Minus;
  return (
    <>
      <span
        className={cn(
          "font-medium whitespace-nowrap",
          points !== 0 && (points > 0 === upIsBad ? "text-destructive" : "text-ok"),
        )}
      >
        <Icon aria-hidden className="mr-0.5 inline size-[0.85em] align-[-0.1em]" />
        {points > 0 ? "+" : points < 0 ? "−" : ""}
        {Math.abs(points).toFixed(1)} pp
      </span>
      <span className={brief ? "sr-only" : undefined}> vs. previous {days} days</span>
    </>
  );
}

/** How a level, such as units in stock, compares with what it was `days` days ago. */
export function LevelChange({ now, before, days }: { now: number; before: number; days: number }) {
  if (!before) return <>{now ? `None ${days} days ago` : "None"}</>;
  return (
    <>
      <Percent now={now} before={before} />
      <span className="sr-only"> compared with {days} days ago</span>
    </>
  );
}
