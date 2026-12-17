export const periods = [7, 30, 90];

/** Reads ?days=, falling back to 30. */
export function readPeriod(value: string | string[] | undefined) {
  const days = Number(value);
  return periods.includes(days) ? days : 30;
}

/** "17 Nov to 16 Dec 2026", ending today. */
export function periodDates(days: number) {
  const from = new Date();
  from.setDate(from.getDate() - days + 1);
  const format = (date: Date, year?: "numeric") =>
    date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year });
  return `${format(from)} to ${format(new Date(), "numeric")}`;
}
