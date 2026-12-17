import type { Metadata } from "next";
import Link from "next/link";
import { AddOrderButton } from "@/components/add-button";
import { BackLinks } from "@/components/back-links";
import { FirstMarketplace } from "@/components/first-marketplace";
import { OrderFilters } from "@/components/order-filters";
import { OrdersTable } from "@/components/orders-table";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { get } from "@/lib/server-api";
import type { Marketplace, Order, Page } from "@/lib/types";

export const metadata: Metadata = { title: "All orders" };

const filterKeys = ["q", "marketplace", "status"];

export default async function AllOrdersPage({ searchParams }: PageProps<"/portal/orders/all">) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of [...filterKeys, "page"]) {
    const value = params[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const [marketplaces, { items, ...paging }] = await Promise.all([
    get<Marketplace[]>("/marketplaces"),
    get<Page<Order>>(`/orders?${query}`),
  ]);
  if (!marketplaces.length) return <FirstMarketplace />;
  return (
    <>
      <BackLinks above={[{ href: "/portal/orders", label: "Orders" }]} page="All orders" />
      <PageHeader title="All orders" description="Every order, newest first.">
        <AddOrderButton marketplaces={marketplaces} />
      </PageHeader>
      <OrderFilters marketplaces={marketplaces} />
      {items.length ? (
        <Card className="mt-4 px-2 py-2">
          <OrdersTable orders={items} />
        </Card>
      ) : (
        <Empty className="mt-4 border bg-card py-12">
          <EmptyHeader>
            <EmptyTitle>{query.size ? "No orders match" : "No orders yet"}</EmptyTitle>
            <EmptyDescription>
              {query.size ? (
                <>
                  Try a different search, or <Link href="/portal/orders/all">clear the filters</Link>.
                </>
              ) : (
                "Add one and its items are taken out of stock for you."
              )}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <Pagination
        {...paging}
        href={(page) => {
          const next = new URLSearchParams(query);
          next.set("page", String(page));
          return `/portal/orders/all?${next}`;
        }}
      />
    </>
  );
}
