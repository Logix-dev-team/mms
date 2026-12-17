import { Boxes, ChevronRight, CircleX, Coins, Layers, Package, ShoppingCart, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChannelLogo } from "@/components/channel";
import { ComparisonChart } from "@/components/comparison-chart";
import { FirstMarketplace } from "@/components/first-marketplace";
import { MarketplaceButton } from "@/components/marketplace-dialog";
import { MoneyList } from "@/components/money-list";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { Change, StatCard, StatGrid } from "@/components/stat-card";
import { StockHealth } from "@/components/stock-health";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { number, sumMoney } from "@/lib/format";
import { periodDates, readPeriod } from "@/lib/period";
import { get } from "@/lib/server-api";
import type { Marketplace, Performance, Sales } from "@/lib/types";

export const metadata: Metadata = { title: "Marketplaces" };

const noSales: Sales = { units: 0, sales: 0, revenue: [] };

export default async function MarketplacesPage({ searchParams }: PageProps<"/marketplaces">) {
  const days = readPeriod((await searchParams).days);
  const [marketplaces, performance] = await Promise.all([
    get<Marketplace[]>("/marketplaces"),
    get<Performance>(`/performance?days=${days}`),
  ]);
  if (!marketplaces.length) return <FirstMarketplace />;

  const channels = marketplaces.map((m) => {
    const found = performance.marketplaces.find((p) => p.id === m.id);
    return { ...m, current: found?.current ?? noSales, previous: found?.previous ?? noSales };
  });
  const sum = (pick: (c: (typeof channels)[number]) => number) => channels.reduce((n, c) => n + pick(c), 0);
  const revenue = sumMoney(channels.flatMap((c) => c.current.revenue));
  const revenueBefore = sumMoney(channels.flatMap((c) => c.previous.revenue));
  const revenueCurrencies = [...new Set([...revenue, ...revenueBefore].map((r) => r.currency))];

  return (
    <>
      <PageHeader title="Marketplace performance" description="Sales and stock across everywhere you sell.">
        <PeriodPicker days={days} dates={periodDates(days)} />
        <MarketplaceButton />
      </PageHeader>

      <StatGrid>
        <StatCard
          icon={Coins}
          tone="brand"
          label="Revenue"
          value={<MoneyList values={revenue} currency={marketplaces[0].currency} whole />}
        >
          {revenueCurrencies.length > 1 ? (
            "Each currency on its own"
          ) : (
            <Change now={revenue[0]?.cents ?? 0} before={revenueBefore[0]?.cents ?? 0} days={days} />
          )}
        </StatCard>
        <StatCard icon={ShoppingCart} tone="plain" label="Sales recorded" value={number(sum((c) => c.current.sales))}>
          <Change now={sum((c) => c.current.sales)} before={sum((c) => c.previous.sales)} days={days} />
        </StatCard>
        <StatCard icon={Package} tone="brand" label="Units sold" value={number(sum((c) => c.current.units))}>
          <Change now={sum((c) => c.current.units)} before={sum((c) => c.previous.units)} days={days} />
        </StatCard>
        <StatCard icon={Boxes} tone="plain" label="Units in stock" value={number(sum((c) => c.units))}>
          {number(sum((c) => c.variantCount))} SKUs
        </StatCard>
        <StatCard icon={CircleX} tone="out" label="To restock" value={number(sum((c) => c.lowCount + c.outCount))}>
          {number(sum((c) => c.outCount))} out, {number(sum((c) => c.lowCount))} low
        </StatCard>
      </StatGrid>

      <ul className="mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(17rem,100%),1fr))] gap-4">
        {channels.map((c) => {
          const restock = c.lowCount + c.outCount;
          return (
            <li key={c.id}>
              <Card className="relative h-full gap-0 py-0 transition-shadow hover:shadow-md">
                <div className="flex items-center gap-3 border-b bg-linear-to-r from-accent to-card px-5 py-4">
                  <ChannelLogo channel={c.channel} className="size-11" />
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">
                      <Link href={`/marketplaces/${c.id}`} className="after:absolute after:inset-0">
                        {c.name}
                      </Link>
                    </h2>
                    <Badge className={restock ? "bg-low-soft text-low-text" : "bg-accent text-link"}>
                      {restock ? `${number(restock)} to restock` : "Nothing to restock"}
                    </Badge>
                  </div>
                  <ChevronRight aria-hidden className="ml-auto size-5 shrink-0 text-link" />
                </div>
                <dl className="divide-y px-5 py-1">
                  <Row icon={Coins} label="Revenue">
                    <MoneyList values={c.current.revenue} currency={c.currency} />
                  </Row>
                  <Row icon={ShoppingCart} label="Sales recorded">
                    {number(c.current.sales)}
                  </Row>
                  <Row icon={Package} label="Units sold">
                    {number(c.current.units)}
                  </Row>
                  <Row icon={Layers} label="SKUs">
                    {number(c.variantCount)}
                  </Row>
                  <Row icon={Boxes} label="Current stock">
                    {number(c.units)}
                  </Row>
                </dl>
              </Card>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <ComparisonChart
          channels={channels.map((c) => ({ name: c.name, ...c.current }))}
          currencies={revenue.map((r) => r.currency)}
        />
        <StockHealth rows={performance.health} />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Revenue is units sold at the price when they were sold, before returns.
      </p>
    </>
  );
}

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="flex items-center gap-2.5">
        <Icon aria-hidden className="size-4.5 text-link" /> {label}
      </dt>
      <dd className="text-right font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
