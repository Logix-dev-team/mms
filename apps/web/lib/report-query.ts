import { readPeriod } from "./period";

/** The filters that Sales & Revenue and PPC & Advertising share, ready for the API. */
export function reportQuery(params: Record<string, string | string[] | undefined>) {
  const days = readPeriod(params.days);
  const query = new URLSearchParams({ days: String(days) });
  for (const key of ["marketplaces", "currency"]) {
    const value = params[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  return { days, query };
}
