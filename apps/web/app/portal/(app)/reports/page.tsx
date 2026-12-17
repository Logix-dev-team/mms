import {
  CalendarDays,
  } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChannelLogo } from "@/components/channel";
import { CurrencyPicker, MarketplacePicker } from "@/components/channel-pickers";
import { FirstMarketplace } from "@/components/first-marketplace";
import { MonthsChart } from "@/components/months-chart";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { ReportDownloads } from "@/components/report-downloads";
import { Thumb } from "@/components/shared";
import { Percent, StatCard, StatGrid } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { money, monthLabel, number } from "@/lib/format";
import { periodDates } from "@/lib/period";
import { reportQuery } from "@/lib/report-query";
import { getMe } from "@/lib/me";
import { get } from "@/lib/server-api";
import type { Currency, GrowthReport, Marketplace, Mover } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports & Growth" };

export default async function ReportsPage({ searchParams }: PageProps<"/portal/reports">) {
  const { days, query } = reportQuery(await searchParams);
  const [everywhere, { permissions }] = await Promise.all([get<Marketplace[]>("/marketplaces"), getMe()]);
  if (!everywhere.length) return <FirstMarketplace />;
  // A role can have either one without the other.
  const report = permissions.includes("sales.view") ? await get<GrowthReport>(`/growth?${query}`) : undefined;
  const mayDownload = permissions.includes("reports.download");
  if (!report && !mayDownload) redirect("/portal/no-access");

  return (
    <>
      <PageHeader
        title="Reports & Growth"
        description="See how the business is growing, what is driving it, and download the figures."
      >
        <PeriodPicker days={days} dates={periodDates(days)} />
        <MarketplacePicker marketplaces={everywhere} />
        {report && <CurrencyPicker currency={report.currency} currencies={report.currencies} />}
      </PageHeader>
      {report && <GrowthCards report={report} days={days} />}
      <div className={cn("mb-6 grid grid-cols-1 items-start gap-6", report && mayDownload && "xl:grid-cols-[3fr_2fr]")}>
        {report && (
          <Card>
            <CardHeader>
              <CardTitle>Revenue by month ({report.currency})</CardTitle>
            </CardHeader>
            <CardContent>
              <MonthsChart months={report.months} currency={report.currency} />
            </CardContent>
          </Card>
        )}
        {mayDownload && (
          <Card>
            <CardHeader>
              <CardTitle>Download reports</CardTitle>
              <CardDescription className="flex items-center gap-1.5">
                <CalendarDays aria-hidden className="size-4" /> {periodDates(days)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReportDownloads query={query.toString()} days={days} />
              <p className="mt-4 border-t pt-3 text-[13px] text-muted-foreground">
                Files open in Excel or Google Sheets. They follow the period and marketplaces chosen above, and include
                every currency.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
      {report && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <Movers
            title="Growing products"
            products={report.growing}
            currency={report.currency}
            empty="No product brought in more than in the period before."
          />
          <Movers
            title="Slowing products"
            products={report.slowing}
            currency={report.currency}
            empty="No product brought in less than in the period before."
          />
        </div>
      )}
    </>
  );
}

function GrowthCards({ report, days }: { report: GrowthReport; days: number }) {
  const { currency, current, previous, months } = report;
  const average = (f: typeof current) => (f.orders ? f.revenue / f.orders : 0);
  const best = months.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  const cash = (cents: number) => money(cents, currency, true);
  return (
    <>
      <StatGrid>
        <GrowthCard
          label="Revenue growth"
          now={current.revenue}
          before={previous.revenue}
          show={cash}
        />
        <GrowthCard
          label="Order growth"
          now={current.orders}
          before={previous.orders}
          show={number}
        />
        <GrowthCard
          label="Unit growth"
          now={current.units}
          before={previous.units}
          show={number}
        />
        <GrowthCard
          label="Average order growth"
          now={average(current)}
          before={average(previous)}
          show={cash}
        />
        <StatCard label="Best month" value={best.revenue ? cash(best.revenue) : "–"}>
          {best.revenue ? monthLabel(best.month, true) : "No sales in twelve months"}
        </StatCard>
      </StatGrid>
      <p className="-mt-3 mb-6 text-[13px] text-muted-foreground">
        Growth compares the last {days} days with the {days} days before them.
      </p>
    </>
  );
}

function GrowthCard({
  label,
  now,
  before,
  show,
}: {
  label: string;
  now: number;
  before: number;
  show: (value: number) => string;
}) {
  return (
    <StatCard label={label} value={before ? <Percent now={now} before={before} /> : "–"}>
      {before ? `${show(before)} to ${show(now)}` : now ? `${show(now)}, up from none` : "Nothing in either period"}
    </StatCard>
  );
}

function Movers({
  title,
  products,
  currency,
  empty,
}: {
  title: string;
  products: Mover[];
  currency: Currency;
  empty: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {products.length ? (
          <ul className="divide-y">
            {products.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Thumb src={p.image} name={p.name} className="size-11" />
                <div className="mr-auto min-w-0">
                  <Link href={`/portal/products/${p.id}`} className="block truncate font-medium hover:underline">
                    {p.name}
                  </Link>
                  <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <ChannelLogo channel={p.marketplace.channel} className="size-4" />
                    <span className="truncate">{p.marketplace.name}</span>
                  </span>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">
                    {p.current > p.previous ? "+" : "−"}
                    {money(Math.abs(p.current - p.previous), currency, true)}
                  </p>
                  <p className="text-[13px]">
                    {p.previous ? (
                      <Percent now={p.current} before={p.previous} />
                    ) : (
                      <span className="text-muted-foreground">No sales before</span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-muted-foreground">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}
