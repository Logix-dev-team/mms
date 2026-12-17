"use client";

import { RotateCcw, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import type { Marketplace } from "@/lib/types";
import { ChannelLogo } from "./channel";
import { statusChoices } from "./product-details-fields";
import { Dropdown } from "./shared";

const stockChoices = [
  { value: "ok", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

const plain = (values: string[]) => values.map((value) => ({ value, label: value }));

/** The search box and dropdowns above a product list. Each choice is kept in the address. */
export function ProductFilters({
  colors,
  sizes,
  marketplaces = [],
}: {
  colors: string[];
  sizes: string[];
  marketplaces?: Pick<Marketplace, "id" | "name" | "channel">[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.push(next.size ? `${pathname}?${next}` : pathname);
  }

  const filters = [
    {
      key: "marketplace",
      label: "Marketplace",
      choices: marketplaces.map((m) => ({ value: m.id, label: m.name, icon: <ChannelLogo channel={m.channel} /> })),
    },
    { key: "color", label: "Color", choices: plain(colors) },
    { key: "size", label: "Size", choices: plain(sizes) },
    { key: "stock", label: "Stock", choices: stockChoices },
    { key: "status", label: "Status", choices: statusChoices, all: "Active, draft" },
  ].filter((f) => f.choices.length);
  const filtered = params.has("q") || filters.some((f) => params.has(f.key));

  return (
    <Card className="flex-row flex-wrap items-center gap-3 p-4">
      <form
        role="search"
        className="min-w-56 flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          set("q", String(new FormData(e.currentTarget).get("q")).trim());
        }}
      >
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            // Remounts when the search changes elsewhere, such as through "Clear filters".
            key={params.get("q")}
            name="q"
            type="search"
            aria-label="Search products"
            placeholder="Search by product, SKU or color"
            defaultValue={params.get("q") ?? ""}
          />
        </InputGroup>
      </form>
      {filters.map(({ key, label, choices, all = "All" }) => (
        <Dropdown
          key={key}
          prefix={`${label}:`}
          aria-label={`Filter by ${label.toLowerCase()}`}
          className="w-auto max-sm:flex-1"
          // Radix doesn't allow an empty value. The colon keeps it apart from a real color or size.
          choices={[{ value: ":all", label: all }, ...choices]}
          value={params.get(key) || ":all"}
          onValueChange={(value) => set(key, value === ":all" ? "" : value)}
        />
      ))}
      {filtered && (
        <Button variant="link" className="px-2" onClick={() => router.push(pathname)}>
          <RotateCcw aria-hidden /> Clear filters
        </Button>
      )}
    </Card>
  );
}
