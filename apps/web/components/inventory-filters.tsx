"use client";

import { ListFilters } from "./list-filters";
import { stockChoices } from "./product-filters";

export const InventoryFilters = () => (
  <ListFilters
    className="shrink-0 overflow-visible rounded-none p-0 ring-0 max-sm:w-full"
    searchLabel="Search stock"
    placeholder="Search SKU, product or color"
    filters={[{ key: "stock", label: "Stock", choices: stockChoices }]}
  />
);
