import type { Metadata } from "next";
import Link from "next/link";
import { BudgetChart, BudgetRing } from "@/components/budget-chart";
import { AddCampaignButton, CampaignMenu } from "@/components/campaign-dialogs";
import { ChannelLogo } from "@/components/channel";
import { CurrencyPicker, MarketplacePicker } from "@/components/channel-pickers";
import { FirstMarketplace } from "@/components/first-marketplace";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { Change, PointsChange, StatCard, StatGrid } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, monthLabel, number } from "@/lib/format";
import { periodDates } from "@/lib/period";
import { reportQuery } from "@/lib/report-query";
import { getMe } from "@/lib/me";
import { get } from "@/lib/server-api";
import type { AdReport, AdResults, Campaign, Currency, Marketplace } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "PPC & Advertising" };

const add = (all: AdResults[]): AdResults => {
  const sum = (key: keyof AdResults) => all.reduce((n, r) => n + r[key], 0);
  return { spend: sum("spend"), sales: sum("sales"), clicks: sum("clicks"), conversions: sum("conversions") };
};
/** Sales for each unit of currency spent. */
const roas = (r: AdResults) => (r.spend ? r.sales / r.spend : undefined);
/** The share of ad sales that went on ads. */
const acos = (r: AdResults) => (r.sales ? r.spend / r.sales : undefined);

const roasText = (r: AdResults) => (r.spend ? `${roas(r)!.toFixed(2)}x` : "–");
const acosText = (r: AdResults) => (r.sales ? `${(acos(r)! * 100).toFixed(1)}%` : "–");

export default async function AdvertisingPage({ searchParams }: PageProps<"/portal/advertising">) {
  const { days, query } = reportQuery(await searchParams);
  const [everywhere, { workspace, permissions }, { currency, currencies, months, campaigns }] = await Promise.all([
    get<Marketplace[]>("/marketplaces"),
    getMe(),
    get<AdReport>(`/advertising?${query}`),
  ]);
  const selling = everywhere.filter((m) => m.channel !== "warehouse");
  if (!selling.length) return <FirstMarketplace />;

  return (
    <>
      <PageHeader
        title="PPC & Advertising"
        description="Manage ad campaigns, budgets and performance across marketplaces"
      >
        <PeriodPicker days={days} dates={periodDates(days)} />
        <MarketplacePicker marketplaces={selling} />
        {currency && <CurrencyPicker currency={currency} currencies={currencies} />}
        {currency && <AddCampaignButton marketplaces={selling} />}
      </PageHeader>
      {currency ? (
        <Report days={days} currency={currency} months={months} campaigns={campaigns} target={workspace.targetRoas / 100}
          maySetTarget={permissions.includes("settings.manage")}
        />
      ) : (
        <Empty className="border bg-card py-16">
          <EmptyHeader>
            <EmptyTitle>{query.has("marketplaces") ? "No campaigns here" : "Add your first campaign"}</EmptyTitle>
            <EmptyDescription>
              Give each campaign a monthly budget, then enter what it spent and sold. You&apos;ll see here which ones pay
              off.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AddCampaignButton marketplaces={selling} />
          </EmptyContent>
        </Empty>
      )}
    </>
  );
}

function Report({
  days,
  currency,
  months,
  campaigns,
  target,
  maySetTarget,
}: {
  days: number;
  currency: Currency;
  months: AdReport["months"];
  campaigns: Campaign[];
  /** The ROAS wanted, such as 3. */
  target: number;
  maySetTarget: boolean;
}) {
  const now = add(campaigns.map((c) => c.current));
  const before = add(campaigns.map((c) => c.previous));
  const month = months[months.length - 1];
  const left = month.budget - month.spend;

  return (
    <>
      <StatGrid>
        <StatCard label="Ad spend" value={money(now.spend, currency, true)}>
          <Change now={now.spend} before={before.spend} days={days} upIsBad />
        </StatCard>
        <StatCard label="Ad sales" value={money(now.sales, currency, true)}>
          <Change now={now.sales} before={before.sales} days={days} brief />
        </StatCard>
        <StatCard label="ROAS" value={roasText(now)}>
          <Change now={roas(now) ?? 0} before={roas(before) ?? 0} days={days} brief />
        </StatCard>
        <StatCard label="ACOS" value={acosText(now)}>
          <PointsChange now={acos(now)} before={acos(before)} days={days} upIsBad brief />
        </StatCard>
        <StatCard label="Clicks" value={number(now.clicks)}>
          <Change now={now.clicks} before={before.clicks} days={days} brief />
        </StatCard>
        <StatCard label="Conversions" value={number(now.conversions)}>
          <Change now={now.conversions} before={before.conversions} days={days} brief />
        </StatCard>
      </StatGrid>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Monthly budget vs. spend (
              {currency})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BudgetChart months={months} currency={currency} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Budget utilization</CardTitle>
            <Badge variant="secondary" className="h-7 px-3 text-sm">
              {monthLabel(month.month, true)}
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-center gap-6">
            <BudgetRing budget={month.budget} spend={month.spend} />
            <dl className="min-w-52 flex-1 divide-y">
              {[
                { label: "Total budget", cents: month.budget, color: "bg-[#c3cbe6]" },
                {
                  label: "Total spend",
                  cents: month.spend,
                  color: left < 0 ? "bg-destructive" : "bg-[#3f5fd6]",
                },
                { label: left < 0 ? "Over budget by" : "Remaining", cents: Math.abs(left), color: "bg-secondary" },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-2 py-3">
                  <span aria-hidden className={cn("size-3.5 rounded-[3px]", row.color)} />
                  <dt className="mr-auto">{row.label}</dt>
                  <dd className="font-semibold whitespace-nowrap tabular-nums">{money(row.cents, currency)}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-3 pb-2">
        <CardHeader>
          <CardTitle>Campaign performance</CardTitle>
        </CardHeader>
        <div className="px-2">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Campaign</TableHead>
                <TableHead>Marketplace</TableHead>
                <TableHead className="text-right">Ad spend</TableHead>
                <TableHead className="text-right">Ad sales</TableHead>
                <TableHead className="text-center" title="Ad sales divided by ad spend">
                  ROAS
                </TableHead>
                <TableHead className="text-center" title="Ad spend as a share of ad sales">
                  ACOS
                </TableHead>
                <TableHead>Budget used in {monthLabel(month.month)}</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="min-w-40 font-medium whitespace-normal">{c.name}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <ChannelLogo channel={c.marketplace.channel} className="size-6" /> {c.marketplace.name}
                    </span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {money(c.current.spend, currency)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {money(c.current.sales, currency)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Ratio results={c.current} target={target}>{roasText(c.current)}</Ratio>
                  </TableCell>
                  <TableCell className="text-center">
                    <Ratio results={c.current} target={target}>{acosText(c.current)}</Ratio>
                  </TableCell>
                  <TableCell>
                    <BudgetBar budget={c.budget} spend={c.monthSpend} />
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      className={cn(
                        "h-7 px-3 text-sm",
                        c.status === "active" ? "bg-ok-soft text-ok" : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {c.status === "active" ? "Active" : "Paused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <CampaignMenu campaign={c} currency={currency} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="px-5 pb-2 text-[13px] text-muted-foreground">
          ROAS and ACOS are green from {target}x ROAS, red below 1x.{" "}
          {maySetTarget && (
            <Link href="/portal/settings" className="font-medium text-link hover:underline">
              Change the target
            </Link>
          )}
        </p>
      </Card>
    </>
  );
}

/** Green from the target in Settings. Red below 1x, where ads cost more than they sell. */
function Ratio({ results, target, children }: { results: AdResults; target: number; children: string }) {
  const value = roas(results);
  return (
    <Badge
      className={cn(
        "h-7 px-2.5 text-sm tabular-nums",
        value === undefined
          ? "bg-transparent text-muted-foreground"
          : value >= target
            ? "bg-ok-soft text-ok"
            : value >= 1
              ? "bg-low-soft text-low-text"
              : "bg-out-soft text-destructive",
      )}
    >
      {children}
    </Badge>
  );
}

function BudgetBar({ budget, spend }: { budget: number; spend: number }) {
  if (!budget) return <span className="text-muted-foreground">No budget</span>;
  const used = (spend / budget) * 100;
  return (
    <div className="flex min-w-36 items-center gap-3">
      <div aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full", used > 100 ? "bg-destructive" : "bg-[#3f5fd6]")}
          style={{ width: `${Math.min(used, 100)}%` }}
        />
      </div>
      <span className={cn("w-11 text-right tabular-nums", used > 100 && "font-semibold text-destructive")}>
        {Math.round(used)}%
      </span>
    </div>
  );
}
