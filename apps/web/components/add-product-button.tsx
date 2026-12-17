import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChannelLogo } from "./channel";
import type { Marketplace } from "@/lib/types";

const formFor = (id: string) => `/marketplaces/${id}/products/new`;

/** Asks which marketplace first when there is more than one. */
export function AddProductButton({ marketplaces }: { marketplaces: Pick<Marketplace, "id" | "name" | "channel">[] }) {
  if (marketplaces.length === 1) {
    return (
      <Button asChild size="lg">
        <Link href={formFor(marketplaces[0].id)}>
          <Plus aria-hidden /> Add product
        </Link>
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="lg">
          <Plus aria-hidden /> Add product <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Add it to</DropdownMenuLabel>
        {marketplaces.map((m) => (
          <DropdownMenuItem key={m.id} asChild>
            <Link href={formFor(m.id)}>
              <ChannelLogo channel={m.channel} />
              {m.name}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
