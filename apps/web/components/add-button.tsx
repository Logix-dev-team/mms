"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Can } from "./me-provider";
import { ChannelLogo } from "./channel";
import { SEARCH_FROM, SearchMenu } from "./search-menu";
import type { Marketplace } from "@/lib/types";

type Props = { marketplaces: Pick<Marketplace, "id" | "name" | "channel">[] };

export const AddProductButton = (props: Props) => (
  <Can do="products.manage">
    <AddButton {...props} label="Add product" form="products/new" />
  </Can>
);

/** Warehouses are left out, since they don't sell. */
export function AddOrderButton({ marketplaces }: Props) {
  const selling = marketplaces.filter((m) => m.channel !== "warehouse");
  return (
    <Can do="orders.manage">
      {selling.length > 0 && <AddButton marketplaces={selling} label="Add order" form="orders/new" />}
    </Can>
  );
}

/** Links to a form under a marketplace. Asks which marketplace first when there is more than one. */
function AddButton({ marketplaces, label, form }: Props & { label: string; form: string }) {
  const router = useRouter();
  if (marketplaces.length === 1) {
    return (
      <Button asChild size="lg">
        <Link href={`/portal/marketplaces/${marketplaces[0].id}/${form}`}>
          <Plus aria-hidden /> {label}
        </Link>
      </Button>
    );
  }
  const button = (
    <Button size="lg">
      <Plus aria-hidden /> {label} <ChevronDown aria-hidden />
    </Button>
  );
  if (marketplaces.length >= SEARCH_FROM) {
    return (
      <SearchMenu
        align="end"
        className="w-64"
        label="Marketplaces"
        choices={marketplaces.map((m) => ({ value: m.id, label: m.name, icon: <ChannelLogo channel={m.channel} /> }))}
        onPick={(id) => router.push(`/portal/marketplaces/${id}/${form}`)}
        trigger={<Popover.Trigger asChild>{button}</Popover.Trigger>}
      />
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Add it to</DropdownMenuLabel>
        {marketplaces.map((m) => (
          <DropdownMenuItem key={m.id} asChild>
            <Link href={`/portal/marketplaces/${m.id}/${form}`}>
              <ChannelLogo channel={m.channel} />
              {m.name}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
