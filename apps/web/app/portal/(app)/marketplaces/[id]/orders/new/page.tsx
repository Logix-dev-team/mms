import type { Metadata } from "next";
import { BackLinks } from "@/components/back-links";
import { ChannelLogo } from "@/components/channel";
import { NewOrderForm } from "@/components/new-order-form";
import { PageHeader } from "@/components/page-header";
import { requirePermission } from "@/lib/me";
import { get } from "@/lib/server-api";
import type { Marketplace } from "@/lib/types";

export const metadata: Metadata = { title: "Add order" };

export default async function NewOrderPage({ params }: PageProps<"/portal/marketplaces/[id]/orders/new">) {
  await requirePermission("orders.manage");
  const { id } = await params;
  const marketplace = await get<Marketplace>(`/marketplaces/${encodeURIComponent(id)}`);
  return (
    <div className="max-w-5xl">
      <BackLinks above={[{ href: "/portal/orders", label: "Orders" }]} page="Add order" />
      <PageHeader
        title="Add order"
        icon={<ChannelLogo channel={marketplace.channel} className="size-12" />}
        description={`Sold on ${marketplace.name}. Saving it takes the items out of stock.`}
      />
      <NewOrderForm marketplaceId={marketplace.id} />
    </div>
  );
}
