"use client";

import { AlertTriangle, Check, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Knives customers wanted on Amazon each day. */
const wanted = [3, 4, 3, 5, 4, 4, 3];
const START = 20;
/** The sample shop's low-stock level, as in the hero. */
const LOW = 15;
const PRICE = 195;
/** In Stoklix the owner sees "Low" on Tuesday, sends 30 from the warehouse on Wednesday, and they arrive on Friday. */
const SENT = 2;
const ARRIVES = 4;
const MOVED = 30;

type Day = { left: number; missed: number; onTheWay: number };
const week = (restock: boolean) => {
  let left = START;
  let missed = 0;
  return wanted.map((want, i): Day => {
    if (restock && i === ARRIVES) left += MOVED;
    const sold = Math.min(want, left);
    left -= sold;
    missed += want - sold;
    return { left, missed, onTheWay: restock && i >= SENT && i < ARRIVES ? MOVED : 0 };
  });
};
const sheet = week(false);
const stoklix = week(true);

const fullDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const sheetNote = [
  "Orders come in. The sheet still says 20.",
  "Running low. The sheet still says 20.",
  "Still 20 on the sheet.",
  "5 left, and nobody knows.",
  "1 left.",
  "Sold out. Customers buy elsewhere.",
  "Sunday: you update the sheet and find out.",
];
const stoklixNote = [
  "Every order is counted as it comes in.",
  "Below 15, so Stoklix marks it Low.",
  "You send 30 from the warehouse.",
  "30 on the way.",
  "The 30 arrive.",
  "Selling as normal.",
  "Not one sale missed.",
];

const money = (n: number) => `AED ${(n * PRICE).toLocaleString("en-GB")}`;

/** Seven bars, one a day, for what was left at night. */
function Bars({ data, day, tone }: { data: Day[]; day: number; tone: "sheet" | "stoklix" }) {
  const top = 40;
  return (
    <div aria-hidden className="flex h-28 items-end gap-1.5 sm:gap-2.5">
      {data.map(({ left, onTheWay }, i) => {
        const shown = i <= day;
        return (
          <div key={days[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <div className="flex w-full flex-1 flex-col justify-end">
              {/* Units on the way sit on top of the bar, striped, because they are counted but not there yet. */}
              <div
                className="w-full rounded-t-[4px] bg-[repeating-linear-gradient(135deg,var(--color-leaf)_0_3px,transparent_3px_7px)] transition-[height] duration-500 ease-out"
                style={{ height: shown ? `${(onTheWay / top) * 100}%` : 0 }}
              />
              <div
                className={cn(
                  "w-full transition-[height,background-color] duration-500 ease-out",
                  onTheWay && shown ? "" : "rounded-t-[4px]",
                  !shown
                    ? "bg-night/6"
                    : left === 0
                      ? "bg-destructive/70"
                      : tone === "sheet"
                        ? "bg-night/25" // A sheet nobody has updated can't warn anyone.
                        : left <= LOW
                          ? "bg-low"
                          : "bg-leaf",
                )}
                style={{ height: `${shown ? Math.max(left / top, left ? 0 : 0.04) * 100 : 4}%` }}
              />
            </div>
            <span className={cn("text-[12px]", i === day ? "font-semibold text-night" : "text-night/40")}>{days[i].slice(0, 1)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** How long each day stays on screen, and how long Sunday is held before the week starts again. */
const DAY_MS = 1500;
const HOLD_MS = 4000;

/**
 * One week of a knife on Amazon, counted twice: in a spreadsheet updated on Sundays, and in Stoklix. It plays by
 * itself while it is on screen, day after day, and starts the week again after Sunday.
 */
export function WeekScene() {
  const [day, setDay] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [still, setStill] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Without motion, the week is shown as it ends.
      setStill(true);
      setDay(days.length - 1);
      return;
    }
    const element = root.current;
    if (!element) return;
    const seen = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.45 });
    seen.observe(element);
    return () => seen.disconnect();
  }, []);

  // The next day, or Monday again after Sunday has been held for a while. Waits while off screen.
  useEffect(() => {
    if (still || !onScreen) return;
    const last = day === days.length - 1;
    const next = window.setTimeout(() => setDay(last ? 0 : day + 1), last ? HOLD_MS : DAY_MS);
    return () => clearTimeout(next);
  }, [day, onScreen, still]);

  const a = sheet[day];
  const b = stoklix[day];

  return (
    <div ref={root}>
      {/* Which day it is, and how much of the week has gone. */}
      <div className="mb-5 flex items-center gap-5">
        <p className="w-28 shrink-0 font-display text-xl tabular-nums">
          <span className="sr-only">Now showing </span>
          {fullDays[day]}
        </p>
        <div aria-hidden className="grid flex-1 grid-cols-7 gap-1.5">
          {days.map((name, i) => (
            <span
              key={name}
              className={cn(
                "h-1.5 rounded-full transition-colors duration-500",
                i < day ? "bg-beam/60" : i === day ? "bg-beam shadow-[0_0_12px_rgb(255_106_19/0.8)]" : "bg-glass/10",
              )}
            />
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Side
          label="Counted in a spreadsheet"
          title="Spreadsheet"
          tag="Checked on Sundays"
          left={a.left}
          note={sheetNote[day]}
          data={sheet}
          day={day}
          tone="sheet"
          result={a.missed ? `${a.missed} sales missed, ${money(a.missed)}` : "No sales missed yet"}
          bad={a.missed > 0}
        />
        <Side
          label="Counted in Stoklix"
          title="Stoklix"
          tag="Live"
          left={b.left}
          note={stoklixNote[day]}
          data={stoklix}
          day={day}
          tone="stoklix"
          result="No sales missed"
          onTheWay={b.onTheWay}
        />
      </div>
    </div>
  );
}

function Side(props: {
  label: string;
  title: string;
  tag: string;
  left: number;
  note: string;
  data: Day[];
  day: number;
  tone: "sheet" | "stoklix";
  result: string;
  bad?: boolean;
  onTheWay?: number;
}) {
  const { label, title, tag, left, note, data, day, tone, result, bad, onTheWay } = props;
  const ours = tone === "stoklix";
  return (
    <section
      aria-label={label}
      className={cn(
        "flex flex-col rounded-3xl p-5 sm:p-7",
        ours ? "bg-mist ring-1 ring-leaf/40" : "border border-night/12 bg-white",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">{title}</p>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px]",
            ours ? "bg-leaf-soft font-medium text-leaf-text" : "bg-night/6 text-night/60",
          )}
        >
          {ours && <span aria-hidden className="size-1.5 rounded-full bg-leaf motion-safe:animate-pulse" />}
          {tag}
        </span>
      </div>
      <div className="mt-6 flex items-baseline gap-2.5">
        <span className={cn("font-display text-6xl tabular-nums transition-colors", !left && "text-destructive")}>{left}</span>
        <span className="text-night/55">left</span>
        {ours && left <= LOW && (
          <span
            key={`low-${day}`}
            className="rounded-md bg-low-soft px-1.5 py-0.5 text-[12px] font-semibold text-low-text animate-in zoom-in-75 fade-in animation-duration-300 motion-reduce:animate-none"
          >
            Low
          </span>
        )}
        {!left && <span className="rounded-md bg-out-soft px-1.5 py-0.5 text-[12px] font-semibold text-destructive">Sold out</span>}
      </div>
      <div className="mt-5">
        <Bars data={data} day={day} tone={tone} />
      </div>
      <p aria-live="polite" className="mt-5 flex min-h-7 items-center gap-2 text-night/75">
        {onTheWay ? <Truck aria-hidden className="size-4.5 shrink-0 text-leaf-text" /> : null}
        {note}
      </p>
      <p
        className={cn(
          "mt-4 flex items-center gap-2 rounded-xl px-3.5 py-3 font-semibold transition-colors duration-500",
          ours ? "bg-leaf-soft text-leaf-text" : bad ? "bg-out-soft text-destructive" : "bg-night/4 text-night/60",
        )}
      >
        {ours ? <Check aria-hidden className="size-4.5 shrink-0" /> : <AlertTriangle aria-hidden className="size-4.5 shrink-0" />}
        {result}
      </p>
    </section>
  );
}
