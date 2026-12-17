import { CircleCheck, History, } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FirstMarketplace } from "@/components/first-marketplace";
import { InventoryDistribution } from "@/components/inventory-distribution";
import { InventoryFilters } from "@/components/inventory-filters";
import { InventoryTable } from "@/components/inventory-table";
import { TransferRow } from "@/components/move-stock";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { PeriodPicker } from "@/components/period-picker";
import { LevelChange, StatCard, StatGrid } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { number, plural, share } from "@/lib/format";
import { periodDates, readPeriod } from "@/lib/period";
import { IN_TRANSIT_COLOR, placeColors } from "@/lib/place-colors";
import { get } from "@/lib/server-api";
import type { InventoryItem, InventorySummary, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Inventory & Stock" };

export default async function InventoryPage({ searchParams }: PageProps<"/portal/activity">) {
  const params = await searchParams;
  const days = readPeriod(params.days);
  const query = new URLSearchParams();
  for (const key of ["q", "stock", "page"]) {
    const value = params[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const [{ places, inTransit, skus }, { items, ...paging }] = await Promise.all([
    get<InventorySummary>(`/inventory/summary?days=${days}`),
    get<Page<InventoryItem>>(`/inventory?${query}`),
  ]);
  if (!places.length) return <FirstMarketplace />;

  const sum = (key: "units" | "before") => places.reduce((n, p) => n + p[key], 0) + inTransit[key];
  const total = sum("units");
  const colors = placeColors(places);
  const filtered = query.has("q") || query.has("stock");

  return (
    <>
      <PageHeader
        title="Inventory & Stock"
        description="Real-time inventory across all sales channels"
      >
        <Button asChild variant="outline" className="h-10">
          <Link href="/portal/activity/history">
            <History aria-hidden /> Stock history
          </Link>
        </Button>
        <PeriodPicker days={days} dates={periodDates(days)} />
      </PageHeader>

      <StatGrid>
        <StatCard label="Total stock" value={<Units n={total} />}>
          <LevelChange now={total} before={sum("before")} days={days} />
        </StatCard>
        {places.map((p) => (
          <StatCard
            key={p.id} channel={p.channel}
            label={p.name}
            value={<Units n={p.units} />}
          >
            <LevelChange now={p.units} before={p.before} days={days} />
          </StatCard>
        ))}
        <StatCard label="In transit" value={<Units n={inTransit.units} />}>
          <LevelChange now={inTransit.units} before={inTransit.before} days={days} />
        </StatCard>
      </StatGrid>

      <div className="grid grid-cols-1 gap-6">
        <div>
          <Card className="gap-4 pb-2">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Product & SKU stock
                <span className="ml-1 font-normal text-muted-foreground">({plural(paging.total, "SKU")})</span>
              </CardTitle>
              <InventoryFilters />
            </CardHeader>
            {items.length ? (
              <div className="px-2">
                <InventoryTable items={items} places={places} />
              </div>
            ) : (
              <CardContent className="py-8 text-center text-muted-foreground">
                {filtered ? (
                  <>
                    No SKUs match. Try a different search, or{" "}
                    <Link href="/portal/activity" className="font-medium text-link hover:underline">
                      clear the filters
                    </Link>
                    .
                  </>
                ) : (
                  "Add a product to a marketplace and its stock shows up here."
                )}
              </CardContent>
            )}
          </Card>
          <Pagination
            {...paging}
            href={(page) => {
              const next = new URLSearchParams(query);
              next.set("page", String(page));
              if (days !== 30) next.set("days", String(days));
              return `/portal/activity?${next}`;
            }}
          />
        </div>

        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Inventory distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <InventoryDistribution
                slices={[
                  ...places.map((p) => ({ name: p.name, units: p.units, color: colors.get(p.id)! })),
                  { name: "In transit", units: inTransit.units, color: IN_TRANSIT_COLOR },
                ]}
              />
            </CardContent>
          </Card>

          {inTransit.transfers.length > 0 && (
            <Card className="gap-1 pb-2">
              <CardHeader>
                <CardTitle>On the way</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="max-h-80 divide-y overflow-y-auto">
                  {inTransit.transfers.map((t) => (
                    <TransferRow key={t.id} transfer={t} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Key inventory insights</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {insights({ places, inTransit, skus }, total).map((text) => (
                  <li key={text} className="flex items-start gap-2.5">
                    <CircleCheck aria-hidden className="mt-0.5 size-4.5 shrink-0 text-ok" /> {text}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

const Units = ({ n }: { n: number }) => (
  <>
    {number(n)} <span className="text-base font-semibold">{n === 1 ? "unit" : "units"}</span>
  </>
);

/** The figures on the page put into sentences, most important first. */
function insights({ places, skus }: InventorySummary, total: number) {
  const [most, ...rest] = places.filter((p) => p.units).toSorted((a, b) => b.units - a.units);
  const are = (n: number) => `${plural(n, "SKU")} ${n === 1 ? "is" : "are"}`;
  return [
    `Total stock: ${plural(total, "unit")} across all channels.`,
    most && `${most.name} holds ${share(most.units, total)} of total inventory.`,
    ...rest.slice(0, 2).map((p) => `${p.name} stock: ${plural(p.units, "unit")} (${share(p.units, total)}).`),
    skus.low > 0 && `${are(skus.low)} low in stock.`,
    skus.out > 0 && `${are(skus.out)} out of stock.`,
    skus.ok > 0 && !skus.low && !skus.out && "Every SKU has enough stock in total.",
  ].filter((text) => typeof text === "string");
}
