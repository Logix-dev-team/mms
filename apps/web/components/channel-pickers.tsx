"use client";

import { ChevronDown, Layers } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Currency, Marketplace } from "@/lib/types";
import { useAddress } from "@/lib/use-address";
import { ChannelLogo } from "./channel";
import { SEARCH_FROM, SearchMenu } from "./search-menu";
import { Dropdown } from "./shared";

/** Sets ?marketplaces= to the ones ticked. All of them count as no filter. */
export function MarketplacePicker({ marketplaces }: { marketplaces: Pick<Marketplace, "id" | "name" | "channel">[] }) {
  const { params, set } = useAddress();
  const ids = params.get("marketplaces")?.split(",") ?? [];
  const chosen = marketplaces.filter((m) => ids.includes(m.id));
  const all = chosen.length === 0;
  const names = chosen.map((m) => m.name);

  function toggle(id: string) {
    const next = marketplaces.filter((m) => (m.id === id) !== chosen.some((c) => c.id === m.id));
    set("marketplaces", next.length === marketplaces.length ? "" : next.map((m) => m.id).join());
  }
  const button = (
    <Button variant="outline" className="h-10 max-w-full justify-start gap-2.5 px-3">
      <Layers aria-hidden />
      <span className="max-w-52 truncate">
        {all ? "All marketplaces" : names.slice(0, 2).join(", ")}
        {!all && names.length > 2 && `, +${names.length - 2}`}
      </span>
      <ChevronDown className="text-muted-foreground" aria-hidden />
    </Button>
  );
  if (marketplaces.length >= SEARCH_FROM) {
    return (
      <SearchMenu
        multiple
        align="end"
        label="Marketplaces"
        choices={marketplaces.map((m) => ({ value: m.id, label: m.name, icon: <ChannelLogo channel={m.channel} /> }))}
        chosen={chosen.map((m) => m.id)}
        onPick={toggle}
        trigger={<Popover.Trigger asChild>{button}</Popover.Trigger>}
      />
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {marketplaces.map((m) => (
          <DropdownMenuCheckboxItem
            key={m.id}
            checked={chosen.includes(m)}
            onCheckedChange={() => toggle(m.id)}
            // Stays open, to tick several.
            onSelect={(e) => e.preventDefault()}
          >
            <ChannelLogo channel={m.channel} /> {m.name}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Sets ?currency=. Amounts in different currencies can't be added up, so a page shows one at a time. */
export function CurrencyPicker({ currency, currencies }: { currency: Currency; currencies: Currency[] }) {
  const { set } = useAddress();
  if (currencies.length < 2) return null;
  return (
    <Dropdown
      aria-label="Currency"
      className="h-10! w-auto rounded-md font-medium"
      choices={currencies.map((c) => ({ value: c, label: c }))}
      value={currency}
      onValueChange={(c) => set("currency", c)}
    />
  );
}
