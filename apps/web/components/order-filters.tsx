"use client";

import type { Marketplace } from "@/lib/types";
import { ListFilters } from "./list-filters";
import { orderStatusChoices } from "./order-status";
import { marketplaceFilter } from "./product-filters";

export function OrderFilters({ marketplaces }: { marketplaces: Marketplace[] }) {
  return (
    <ListFilters
      searchLabel="Search orders"
      placeholder="Search by order, customer, city, product or SKU"
      filters={[marketplaceFilter(marketplaces), { key: "status", label: "Status", choices: orderStatusChoices }]}
    />
  );
}
