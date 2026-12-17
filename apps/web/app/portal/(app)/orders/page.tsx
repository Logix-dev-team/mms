import {
  ArrowRight,
  } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AddOrderButton } from "@/components/add-button";
import { FirstMarketplace } from "@/components/first-marketplace";
import { OrderFunnel } from "@/components/order-funnel";
import { OrdersChart } from "@/components/orders-chart";
import { OrdersTable } from "@/components/orders-table";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { Change, StatCard, StatGrid } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { number, plural, share } from "@/lib/format";
import { periodDates, readPeriod } from "@/lib/period";
import { get } from "@/lib/server-api";
import type { Marketplace, Order, OrderSummary, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };

const sum = (counts: OrderSummary["current"]) => Object.values(counts).reduce((n, c) => n + c, 0);

export default async function OrdersPage({ searchParams }: PageProps<"/portal/orders">) {
  const days = readPeriod((await searchParams).days);
  const [marketplaces, { current, previous, daily }, recent] = await Promise.all([
    get<Marketplace[]>("/marketplaces"),
    get<OrderSummary>(`/orders/summary?days=${days}`),
    get<Page<Order>>("/orders?pageSize=5"),
  ]);
  if (!marketplaces.length) return <FirstMarketplace />;
  const total = sum(current);
  const average = total / days;

  return (
    <>
      <PageHeader title="Orders" description="Manage and track all marketplace and website orders in one place.">
        <PeriodPicker days={days} dates={periodDates(days)} />
        <AddOrderButton marketplaces={marketplaces} />
      </PageHeader>

      <StatGrid>
        <StatCard label="Total orders" value={number(total)}>
          <Change now={total} before={sum(previous)} days={days} />
        </StatCard>
        <StatCard label="Pending orders" value={number(current.new)}>
          <Change now={current.new} before={previous.new} days={days} brief />
        </StatCard>
        <StatCard label="Shipped orders" value={number(current.shipped)}>
          <Change now={current.shipped} before={previous.shipped} days={days} brief />
        </StatCard>
        <StatCard label="Delivered orders" value={number(current.delivered)}>
          <Change now={current.delivered} before={previous.delivered} days={days} brief />
        </StatCard>
        <StatCard label="Cancelled orders" value={number(current.cancelled)}>
          <Change now={current.cancelled} before={previous.cancelled} days={days} brief upIsBad />
        </StatCard>
        <StatCard
          label="Return rate"
          value={share(current.returned, total)}
        >
          ({plural(current.returned, "return")})
        </StatCard>
      </StatGrid>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[9fr_11fr]">
        <Card>
          <CardHeader>
            <CardTitle>Order progress</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderFunnel counts={current} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Daily orders trend</CardTitle>
            <p className="text-sm text-muted-foreground">
              Average a day: <strong className="text-foreground">{number(+average.toFixed(average < 10 ? 1 : 0))}</strong>
            </p>
          </CardHeader>
          <CardContent>
            <OrdersChart daily={daily} />
          </CardContent>
        </Card>
      </div>

      <Card className="gap-3 pb-2">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Recent orders</CardTitle>
          {recent.total > 0 && (
            <Button asChild variant="outline">
              <Link href="/portal/orders/all">
                View all orders <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </CardHeader>
        {recent.items.length ? (
          <div className="px-2">
            <OrdersTable orders={recent.items} />
          </div>
        ) : (
          <CardContent className="pb-4 text-muted-foreground">
            No orders yet. Add one and its items are taken out of stock for you.
          </CardContent>
        )}
      </Card>
    </>
  );
}
