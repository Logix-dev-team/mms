import type { Metadata } from "next";
import { BackLinks } from "@/components/back-links";
import { NewProductForm } from "@/components/new-product-form";
import { get } from "@/lib/server-api";
import type { Marketplace } from "@/lib/types";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage({ params }: PageProps<"/marketplaces/[id]/products/new">) {
  const { id } = await params;
  const marketplace = await get<Marketplace>(`/marketplaces/${encodeURIComponent(id)}`);
  return (
    <div className="max-w-5xl">
      <BackLinks
        above={[
          { href: "/marketplaces", label: "Marketplaces" },
          { href: `/marketplaces/${marketplace.id}`, label: marketplace.name },
        ]}
        page="Add product"
      />
      <h1 className="mb-6 text-2xl font-semibold">Add product</h1>
      <NewProductForm marketplaceId={marketplace.id} usualCurrency={marketplace.currency} />
    </div>
  );
}
