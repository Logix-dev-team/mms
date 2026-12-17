import { Coins } from "lucide-react";
import type { Metadata } from "next";
import { AddProductButton } from "@/components/add-product-button";
import { InventoryStats } from "@/components/inventory-stats";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { ChannelLogo } from "@/components/channel";
import { BackLinks } from "@/components/back-links";
import { MarketplaceButton } from "@/components/marketplace-dialog";
import { ProductList } from "@/components/product-list";
import { MoneyList } from "@/components/money-list";
import { get } from "@/lib/server-api";
import type { Marketplace } from "@/lib/types";

type Props = PageProps<"/marketplaces/[id]">;

const load = (id: string) => get<Marketplace>(`/marketplaces/${encodeURIComponent(id)}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load((await params).id)).name };
}

export default async function MarketplacePage({ params, searchParams }: Props) {
  const { id } = await params;
  const marketplace = await load(id);

  return (
    <>
      <BackLinks above={[{ href: "/marketplaces", label: "Marketplaces" }]} page={marketplace.name} />
      <PageHeader
        title={marketplace.name}
        icon={<ChannelLogo channel={marketplace.channel} className="size-12" />}
        description={marketplace.description}
      >
        <MarketplaceButton marketplace={marketplace} />
        <AddProductButton marketplaces={[marketplace]} />
      </PageHeader>
      <InventoryStats marketplaces={[marketplace]}>
        <StatCard
          icon={Coins}
          tone="plain"
          label="Stock value"
          value={<MoneyList values={marketplace.values} currency={marketplace.currency} whole />}
        >
          At selling price
        </StatCard>
      </InventoryStats>
      <ProductList
        path={`/marketplaces/${marketplace.id}`}
        marketplace={marketplace.id}
        searchParams={await searchParams}
      />
    </>
  );
}
