"use client";

import { Store } from "lucide-react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useCan } from "./me-provider";
import { MarketplaceButton } from "./marketplace-dialog";

export function FirstMarketplace() {
  const mayAdd = useCan()("marketplaces.manage");
  return (
    <Empty className="border bg-card py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Store />
        </EmptyMedia>
        <EmptyTitle>{mayAdd ? "Add your first marketplace" : "No marketplaces yet"}</EmptyTitle>
        <EmptyDescription>
          A marketplace is a place you sell, such as a shop or a website. It holds its own products, variants and stock.
          {!mayAdd && " Your role can't add one, so ask someone who manages this workspace."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <MarketplaceButton />
      </EmptyContent>
    </Empty>
  );
}
