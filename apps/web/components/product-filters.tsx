"use client";

import type { Marketplace } from "@/lib/types";
import { ChannelLogo } from "./channel";
import { ListFilters } from "./list-filters";
import { statusChoices } from "./product-details-fields";

export const stockChoices = [
  { value: "ok", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

const plain = (values: string[]) => values.map((value) => ({ value, label: value }));

type Listed = Pick<Marketplace, "id" | "name" | "channel">;

export const marketplaceFilter = (marketplaces: Listed[]) => ({
  key: "marketplace",
  label: "Marketplace",
  choices: marketplaces.map((m) => ({ value: m.id, label: m.name, icon: <ChannelLogo channel={m.channel} /> })),
});

export function ProductFilters({
  colors,
  sizes,
  marketplaces = [],
}: {
  colors: string[];
  sizes: string[];
  marketplaces?: Listed[];
}) {
  return (
    <ListFilters
      searchLabel="Search products"
      placeholder="Search by product, SKU or color"
      filters={[
        marketplaceFilter(marketplaces),
        { key: "color", label: "Color", choices: plain(colors) },
        { key: "size", label: "Size", choices: plain(sizes) },
        { key: "stock", label: "Stock", choices: stockChoices },
        { key: "status", label: "Status", choices: statusChoices, all: "Active, draft" },
      ]}
    />
  );
}
