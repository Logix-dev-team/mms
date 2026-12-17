import type { Metadata } from "next";
import Link from "next/link";
import { ChannelLogo } from "@/components/channel";
import { CurrencyPicker, MarketplacePicker } from "@/components/channel-pickers";
import { FirstMarketplace } from "@/components/first-marketplace";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { RevenueChart } from "@/components/revenue-chart";
import { Change, Percent, PointsChange, StatCard, StatGrid } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, number, share } from "@/lib/format";
import { periodDates } from "@/lib/period";
import { placeColors } from "@/lib/place-colors";
import { reportQuery } from "@/lib/report-query";
import { get } from "@/lib/server-api";
import type { Marketplace, SalesFigures, SalesReport } from "@/lib/types";

export const metadata: Metadata = { title: "Sales & Revenue" };

const add = (all: SalesFigures[]): SalesFigures => {
  const sum = (key: keyof SalesFigures) => all.reduce((n, f) => n + f[key], 0);
  return {
    revenue: sum("revenue"),
    units: sum("units"),
    orders: sum("orders"),
    profit: sum("profit"),
    costedRevenue: sum("costedRevenue"),
  };
};
const average = (f: SalesFigures) => (f.orders ? f.revenue / f.orders : 0);
const margin = (f: SalesFigures) => (f.costedRevenue ? f.profit / f.costedRevenue : undefined);

export default async function SalesPage({ searchParams }: PageProps<"/portal/sales">) {
  const { days, query } = reportQuery(await searchParams);
  const [everywhere, { currency, currencies, marketplaces, daily }] = await Promise.all([
    get<Marketplace[]>("/marketplaces"),
    get<SalesReport>(`/sales?${query}`),
  ]);
  if (!everywhere.length) return <FirstMarketplace />;

  const now = add(marketplaces.map((m) => m.current));
  const before = add(marketplaces.map((m) => m.previous));
  // From every marketplace, so that filtering doesn't change one's color.
  const colors = placeColors(everywhere.toReversed());
  const ranked = marketplaces.toSorted((a, b) => b.current.revenue - a.current.revenue);
  const most = ranked[0]?.current.revenue ?? 0;
  const uncosted = now.revenue - now.costedRevenue;

  return (
    <>
      <PageHeader
        title="Sales & Revenue"
        description="Track sales, revenue, profit and performance across all channels."
      >
        <PeriodPicker days={days} dates={periodDates(days)} />
        <MarketplacePicker marketplaces={everywhere.filter((m) => m.channel !== "warehouse")} />
        <CurrencyPicker currency={currency} currencies={currencies} />
      </PageHeader>

      <StatGrid>
        <StatCard label="Total revenue" value={money(now.revenue, currency, true)}>
          <Change now={now.revenue} before={before.revenue} days={days} />
        </StatCard>
        <StatCard label="Units sold" value={number(now.units)}>
          <Change now={now.units} before={before.units} days={days} brief />
        </StatCard>
        <StatCard label="Average order value" value={money(average(now), currency)}>
          <Change now={average(now)} before={average(before)} days={days} brief />
        </StatCard>
        <StatCard
          label="Gross profit"
          value={now.costedRevenue ? money(now.profit, currency, true) : "–"}
        >
          {now.costedRevenue ? (
            before.profit > 0 ? (
              <Change now={now.profit} before={before.profit} days={days} brief />
            ) : (
              `No profit to compare in the previous ${days} days`
            )
          ) : (
            "Needs unit costs"
          )}
        </StatCard>
        <StatCard label="Gross margin" value={marginText(now)}>
          {now.costedRevenue ? <PointsChange now={margin(now)} before={margin(before)} days={days} brief /> : "Needs unit costs"}
        </StatCard>
      </StatGrid>

      {uncosted > 0 && (
        <p className="mb-6 rounded-xl border border-low/40 bg-low-soft px-4 py-3 text-sm">
          Profit and margin leave out {share(uncosted, now.revenue)} of revenue, from SKUs that had no unit cost when
          they sold. Add costs under{" "}
          <Link href="/portal/products" className="font-medium text-link hover:underline">
            Products & SKUs
          </Link>{" "}
          to include their next sales.
        </p>
      )}

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Revenue trend ({currency})</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart daily={daily} currency={currency} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Revenue by channel</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-6">
              {ranked.map((m) => (
                <li key={m.id}>
                  <div className="mb-2.5 flex items-center gap-2">
                    <ChannelLogo channel={m.channel} className="size-5" />
                    <span className="mr-auto min-w-0 truncate font-medium">{m.name}</span>
                    <span className="whitespace-nowrap tabular-nums">
                      <strong>{money(m.current.revenue, currency, true)}</strong>{" "}
                      <span className="text-muted-foreground">({share(m.current.revenue, now.revenue)})</span>
                    </span>
                  </div>
                  <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${most ? (m.current.revenue / most) * 100 : 0}%`,
                        background: colors.get(m.id),
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-3 pb-2">
        <CardHeader>
          <CardTitle>Sales performance by channel</CardTitle>
        </CardHeader>
        <div className="px-2">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Channel</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Units sold</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Average order</TableHead>
                <TableHead className="text-right">Gross profit</TableHead>
                <TableHead className="text-right">Gross margin</TableHead>
                <TableHead className="text-right">vs. previous period</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranked.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <ChannelLogo channel={m.channel} className="size-6" /> {m.name}
                    </span>
                  </TableCell>
                  <Figures now={m.current} before={m.previous} currency={currency} />
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="bg-transparent font-semibold">
              <TableRow className="hover:bg-transparent">
                <TableCell>Total</TableCell>
                <Figures now={now} before={before} currency={currency} />
              </TableRow>
            </TableFooter>
          </Table>
        </div>
        <p className="px-5 pb-2 text-[13px] text-muted-foreground">
          Revenue leaves out cancelled orders and is before returns.
        </p>
      </Card>
    </>
  );
}

function marginText(f: SalesFigures) {
  const value = margin(f);
  if (value === undefined) return "–";
  return `${(value * 100).toFixed(1).replace("-", "−")}%`;
}

function Figures({
  now,
  before,
  currency,
}: {
  now: SalesFigures;
  before: SalesFigures;
  currency: SalesReport["currency"];
}) {
  const cells = [
    money(now.revenue, currency),
    number(now.units),
    number(now.orders),
    now.orders ? money(average(now), currency) : "–",
    now.costedRevenue ? money(now.profit, currency) : "–",
    marginText(now),
  ];
  return (
    <>
      {cells.map((text, i) => (
        <TableCell key={i} className="text-right whitespace-nowrap tabular-nums">
          {text}
        </TableCell>
      ))}
      <TableCell className="text-right">
        {before.revenue ? <Percent now={now.revenue} before={before.revenue} /> : now.revenue ? "New" : "–"}
      </TableCell>
    </>
  );
}
