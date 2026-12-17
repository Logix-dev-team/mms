import { CircleX, Layers, Package, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { number } from "@/lib/format";
import type { Marketplace } from "@/lib/types";
import { StatCard, StatGrid } from "./stat-card";

/** Headline counts for the marketplaces given, with room for one more card. */
export function InventoryStats({ marketplaces, children }: { marketplaces: Marketplace[]; children: ReactNode }) {
  const sum = (pick: (m: Marketplace) => number) => marketplaces.reduce((n, m) => n + pick(m), 0);
  const skus = sum((m) => m.variantCount);
  const share = (n: number) => (skus ? `${Math.round((n / skus) * 100)}% of SKUs` : "No SKUs yet");
  const low = sum((m) => m.lowCount);
  const out = sum((m) => m.outCount);
  return (
    <StatGrid>
      <StatCard icon={Package} tone="brand" label="Products" value={number(sum((m) => m.productCount))}>
        Archived ones not counted
      </StatCard>
      <StatCard icon={Layers} tone="plain" label="SKUs" value={number(skus)}>
        {number(sum((m) => m.units))} units in stock
      </StatCard>
      <StatCard icon={TriangleAlert} tone="low" label="Low stock SKUs" value={number(low)}>
        {share(low)}
      </StatCard>
      <StatCard icon={CircleX} tone="out" label="Out of stock SKUs" value={number(out)}>
        {share(out)}
      </StatCard>
      {children}
    </StatGrid>
  );
}
