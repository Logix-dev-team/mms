import type { Currency, Money, Variant } from "./types";

/** `whole` leaves out the cents, for headline figures. */
export function money(cents: number, currency: Currency, whole = false) {
  // en-IN groups digits as 1,00,000, which is what rupee amounts use.
  const locale = currency === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    ...(whole && { maximumFractionDigits: 0 }),
  }).format(cents / 100);
}

export const number = (n: number) => n.toLocaleString("en-US");

const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
/** 12500 as "12.5K", for chart axes. */
export const compact = (n: number) => compactFormat.format(n);

export const plural = (n: number, word: string) => `${number(n)} ${word}${n === 1 ? "" : "s"}`;

/** Reads "19.99" as 1999. Returns undefined when it isn't a valid amount. */
export function parseMoney(text: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) return undefined;
  const cents = Math.round(Number(text) * 100);
  return cents <= 2_147_483_647 ? cents : undefined;
}

/** Reads a whole number from 0 to 1,000,000. */
export function parseQuantity(text: string) {
  if (!/^\d+$/.test(text.trim())) return undefined;
  const n = Number(text);
  return n <= 1_000_000 ? n : undefined;
}

export const centsToText = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));

export type StockLevel = "ok" | "low" | "out";
export function stockLevel({ stock, lowStockAt }: Pick<Variant, "stock" | "lowStockAt">): StockLevel {
  if (stock === 0) return "out";
  return stock <= lowStockAt ? "low" : "ok";
}

export const variantName = (product: { optionNames: string[] }, variant: Pick<Variant, "options">) =>
  product.optionNames.map((name) => variant.options[name]).join(" / ");

/** "$10.00 to $15.00", with one range for each currency used. */
export function priceRange(variants: Variant[]) {
  return [...Map.groupBy(variants, (v) => v.currency)]
    .map(([currency, group]) => {
      const prices = group.map((v) => v.priceCents);
      const [low, high] = [Math.min(...prices), Math.max(...prices)];
      return low === high ? money(low, currency) : `${money(low, currency)} to ${money(high, currency)}`;
    })
    .join(", ");
}

/** One total per currency, since amounts in different currencies can't be added up. */
export function sumMoney(amounts: Money[]): Money[] {
  return [...Map.groupBy(amounts, (a) => a.currency)].map(([currency, group]) => ({
    currency,
    cents: group.reduce((n, a) => n + a.cents, 0),
  }));
}

/** The share of the price left after the unit cost, or undefined when either is missing. */
export function marginPercent({ priceCents, costCents }: Pick<Variant, "priceCents" | "costCents">) {
  if (costCents === null || !priceCents) return undefined;
  return Math.round(((priceCents - costCents) / priceCents) * 100);
}

/** "16 Dec", from "2026-12-16". */
export function dayLabel(date: string) {
  // The date is a calendar day, so it is read and shown in one fixed zone.
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** A part of a total, as "27.4%". */
export const share = (part: number, total: number) => `${total ? +((part / total) * 100).toFixed(1) : 0}%`;

/** "Dec", from "2026-12". With `year`, "December 2026". */
export const monthLabel = (month: string, year = false) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: year ? "long" : "short",
    ...(year && { year: "numeric" }),
    timeZone: "UTC",
  });
