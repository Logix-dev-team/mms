import type { Channel, Marketplace } from "./types";

export const IN_TRANSIT_COLOR = "#a9b8f2";

const usual: Partial<Record<Channel, string>> = {
  amazon: "#3f5fd6",
  noon: "#e0a100",
  website: "#a24bd0",
  warehouse: "#1fa67a",
};
const spare = ["#d9622b", "#c8437a", "#5c6470"];

/** A chart color for each marketplace: its channel's own, or the next one free. After the last, they share gray. */
export function placeColors(places: Pick<Marketplace, "id" | "channel">[]) {
  const free = [...Object.values(usual), ...spare];
  const take = (color: string) => free.splice(free.indexOf(color), 1)[0];
  const colors = new Map<string, string>();
  // Own colors go first, so that a second Amazon can't take Noon's.
  for (const { id, channel } of places) {
    const own = usual[channel];
    if (own && free.includes(own)) colors.set(id, take(own));
  }
  for (const { id } of places) {
    if (!colors.has(id)) colors.set(id, free.length ? take(free[0]) : spare[spare.length - 1]);
  }
  return colors;
}
