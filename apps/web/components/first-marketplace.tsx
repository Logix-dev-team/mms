import { Store } from "lucide-react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { MarketplaceButton } from "./marketplace-dialog";

export function FirstMarketplace() {
  return (
    <Empty className="border bg-card py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Store />
        </EmptyMedia>
        <EmptyTitle>Add your first marketplace</EmptyTitle>
        <EmptyDescription>
          A marketplace is a place you sell, such as a shop or a website. It holds its own products, variants and stock.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <MarketplaceButton />
      </EmptyContent>
    </Empty>
  );
}
