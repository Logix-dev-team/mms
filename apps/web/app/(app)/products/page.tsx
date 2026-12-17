import { Store } from "lucide-react";
import type { Metadata } from "next";
import { AddProductButton } from "@/components/add-product-button";
import { ChannelLogo } from "@/components/channel";
import { FirstMarketplace } from "@/components/first-marketplace";
import { InventoryStats } from "@/components/inventory-stats";
import { PageHeader } from "@/components/page-header";
import { ProductList } from "@/components/product-list";
import { StatCard } from "@/components/stat-card";
import { number } from "@/lib/format";
import { get } from "@/lib/server-api";
import type { Marketplace } from "@/lib/types";

export const metadata: Metadata = { title: "Products & SKUs" };

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const params = await searchParams;
  const marketplaces = await get<Marketplace[]>("/marketplaces");
  if (!marketplaces.length) return <FirstMarketplace />;
  return (
    <>
      <PageHeader title="Products & SKUs" description="Products, colors, sizes, prices and stock in one place.">
        <AddProductButton marketplaces={marketplaces} />
      </PageHeader>
      <InventoryStats marketplaces={marketplaces}>
        <StatCard icon={Store} tone="brand" label="Marketplaces" value={number(marketplaces.length)}>
          <span className="flex flex-wrap gap-1.5">
            {[...new Set(marketplaces.map((m) => m.channel))].map((channel) => (
              <ChannelLogo key={channel} channel={channel} className="size-5" />
            ))}
          </span>
        </StatCard>
      </InventoryStats>
      <ProductList path="/products" marketplaces={marketplaces} searchParams={params} />
    </>
  );
}
