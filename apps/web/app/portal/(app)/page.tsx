import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityRow, VariantLabel } from "@/components/activity";
import { ChannelLogo } from "@/components/channel";
import { FirstMarketplace } from "@/components/first-marketplace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { StatCard, StatGrid } from "@/components/stat-card";
import { StockChart } from "@/components/stock-chart";
import { StockCount } from "@/components/stock";
import { MoneyList } from "@/components/money-list";
import { number, plural, sumMoney } from "@/lib/format";
import { periodDates, readPeriod } from "@/lib/period";
import { getMe } from "@/lib/me";
import { sectionsFor } from "@/lib/sections";
import { get } from "@/lib/server-api";
import type { Dashboard, Marketplace } from "@/lib/types";

export default async function DashboardPage({ searchParams }: PageProps<"/portal">) {
  const { permissions } = await getMe();
  if (!permissions.includes("products.view")) redirect(sectionsFor(permissions)[0].href);
  const days = readPeriod((await searchParams).days);
  const [marketplaces, { daily, restock, recent }] = await Promise.all([
    get<Marketplace[]>("/marketplaces"),
    get<Dashboard>(`/dashboard?days=${days}`),
  ]);
  if (!marketplaces.length) return <FirstMarketplace />;

  const sum = (pick: (m: Marketplace) => number) => marketplaces.reduce((n, m) => n + pick(m), 0);
  const low = sum((m) => m.lowCount);
  const out = sum((m) => m.outCount);
  const values = sumMoney(marketplaces.flatMap((m) => m.values));

  return (
    <>
      <PageHeader title="Dashboard" description="Stock across all your marketplaces.">
        <PeriodPicker days={days} dates={periodDates(days)} />
      </PageHeader>

      <StatGrid>
        <StatCard label="Units in stock" value={number(sum((m) => m.units))}>
          {plural(
            sum((m) => m.productCount),
            "product",
          )}
          , {number(sum((m) => m.variantCount))} SKUs
        </StatCard>
        <StatCard
          label="Stock value"
          value={<MoneyList values={values} currency={marketplaces[0].currency} whole />}
        >
          At selling price
        </StatCard>
        <StatCard label="Low stock SKUs" value={number(low)}>
          At or below their low level
        </StatCard>
        <StatCard label="Out of stock SKUs" value={number(out)}>
          Nothing left
        </StatCard>
      </StatGrid>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-1 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Units added and removed</CardTitle>
            </CardHeader>
            <CardContent>
              <StockChart daily={daily} />
            </CardContent>
          </Card>

          <Card className="gap-2 pb-2">
            <CardHeader>
              <CardTitle>Marketplaces</CardTitle>
            </CardHeader>
            <div className="px-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="text-right max-sm:hidden">Products</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">To restock</TableHead>
                    <TableHead className="text-right">Stock value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {marketplaces.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">
                        <Link href={`/portal/marketplaces/${m.id}`} className="flex items-center gap-2 hover:underline">
                          <ChannelLogo channel={m.channel} />
                          {m.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums max-sm:hidden">{number(m.productCount)}</TableCell>
                      <TableCell className="text-right tabular-nums">{number(m.units)}</TableCell>
                      <TableCell className="text-right tabular-nums">{number(m.lowCount + m.outCount)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <MoneyList values={m.values} currency={m.currency} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <Card id="restock" className="scroll-mt-20 gap-2">
            <CardHeader>
              <CardTitle>To restock</CardTitle>
            </CardHeader>
            <CardContent>
              {restock.length === 0 ? (
                <p className="py-4 text-muted-foreground">Every variant is above its low stock level.</p>
              ) : (
                <ul className="divide-y">
                  {restock.map((item) => (
                    <li key={item.variant.id} className="flex items-center justify-between gap-4 py-2.5">
                      <VariantLabel {...item} detail={marketplaces.length > 1 ? item.marketplace.name : undefined} />
                      <StockCount variant={item.variant} />
                    </li>
                  ))}
                </ul>
              )}
              {low + out > restock.length && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Showing {restock.length} of {number(low + out)}. See all{" "}
                  <Link href="/portal/products?stock=out" className="font-medium text-link hover:underline">
                    out of stock
                  </Link>{" "}
                  or{" "}
                  <Link href="/portal/products?stock=low" className="font-medium text-link hover:underline">
                    running low
                  </Link>
                  .
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="gap-2">
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Latest stock changes</CardTitle>
              {recent.length > 0 && (
                <Link href="/portal/activity/history" className="text-sm font-medium text-link hover:underline">
                  See all
                </Link>
              )}
            </CardHeader>
            <CardContent>
              {recent.length === 0 ? (
                <p className="py-4 text-muted-foreground">Changes appear here once products have stock.</p>
              ) : (
                <ul className="divide-y">
                  {recent.map((item) => (
                    <ActivityRow key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
