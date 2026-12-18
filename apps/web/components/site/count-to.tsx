"use client";

import { useCount, useSeen } from "@/lib/use-seen";

/** A figure such as "58,936" or "54.1%" that counts up from zero when it comes into view. */
export function CountTo({ value }: { value: string }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(0.5);
  const number = Number(value.replace(/[^\d.]/g, ""));
  const decimals = value.split(".")[1]?.replace(/\D/g, "").length ?? 0;
  const now = useCount(number, seen);
  const shown = now.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span ref={ref} className="tabular-nums">
      <span aria-hidden>{value.replace(/[\d.,]+/, seen ? shown : "0")}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
