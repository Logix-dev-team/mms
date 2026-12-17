import { Boxes, ChartColumnIncreasing, CircleX, Coins, Package, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BackLinks } from "@/components/back-links";
import { ChannelLogo } from "@/components/channel";
import { MoneyList } from "@/components/money-list";
import { PeriodPicker } from "@/components/period-picker";
import { EditProductButton } from "@/components/product-actions";
import { ProductGallery } from "@/components/product-gallery";
import { Change, StatCard, StatGrid } from "@/components/stat-card";
import { StatusTag } from "@/components/stock";
import { StockChart } from "@/components/stock-chart";
import { StockHistory } from "@/components/stock-history";
import { Swatch } from "@/components/swatch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VariantsTable } from "@/components/variants-table";
import { productColors } from "@/lib/colors";
import { marginPercent, number, plural, priceRange, stockLevel, sumMoney } from "@/lib/format";
import { periodDates, readPeriod } from "@/lib/period";
import { get } from "@/lib/server-api";
import type { Marketplace, Movement, Product, ProductPerformance, Variant } from "@/lib/types";

type Props = PageProps<"/products/[id]">;

const HISTORY = 50;

const load = (id: string) => get<Product>(`/products/${encodeURIComponent(id)}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load((await params).id)).name };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const product = await load((await params).id);
  const days = readPeriod((await searchParams).days);
  const [marketplace, movements, performance] = await Promise.all([
    get<Marketplace>(`/marketplaces/${product.marketplaceId}`),
    get<Movement[]>(`/products/${product.id}/movements?pageSize=${HISTORY}`),
    get<ProductPerformance>(`/products/${product.id}/performance?days=${days}`),
  ]);
  const { variants } = product;
  const { current, previous, daily, sold } = performance;
  const colors = productColors(product, variants);
  const units = variants.reduce((n, v) => n + v.stock, 0);
  const low = variants.filter((v) => stockLevel(v) === "low").length;
  const out = variants.filter((v) => stockLevel(v) === "out").length;
  const values = sumMoney(variants.map((v) => ({ currency: v.currency, cents: v.stock * v.priceCents })));
  const oneCurrency = new Set([...current.revenue, ...previous.revenue].map((r) => r.currency)).size <= 1;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 [&>nav]:mb-0">
        <BackLinks
          above={[
            { href: "/products", label: "Products" },
            { href: `/marketplaces/${marketplace.id}`, label: marketplace.name },
          ]}
          page={product.name}
        />
        <PeriodPicker days={days} dates={periodDates(days)} />
      </div>

      <Card className="mb-6 p-5">
        <div className="flex flex-col gap-6 md:flex-row md:gap-8">
          <ProductGallery name={product.name} images={product.images} colors={colors} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <StatusTag status={product.status} />
                <h1 className="mt-2 text-2xl font-bold wrap-break-word sm:text-[1.75rem]">{product.name}</h1>
                <p className="mt-1 text-xl font-semibold text-link tabular-nums">{priceRange(variants)}</p>
              </div>
              <EditProductButton product={product} />
            </div>

            <dl className="mt-5 grid gap-x-8 border-t sm:grid-cols-2">
              <Detail label="Marketplace">
                <Link href={`/marketplaces/${marketplace.id}`} className="flex items-center gap-2 hover:underline">
                  <ChannelLogo channel={marketplace.channel} /> {marketplace.name}
                </Link>
              </Detail>
              {product.brand && <Detail label="Brand">{product.brand}</Detail>}
              {product.category && <Detail label="Category">{product.category}</Detail>}
              <Detail label="Margin">{marginRange(variants)}</Detail>
              <Detail label="Added">{date(product.createdAt)}</Detail>
              <Detail label="Last edited">{date(product.updatedAt)}</Detail>
              {product.optionNames
                .filter((name) => name !== product.colorOption)
                .map((name) => (
                  <Detail key={name} label={name} wide>
                    <span className="flex flex-wrap gap-1.5">
                      {[...new Set(variants.map((v) => v.options[name]))].map((value) => (
                        <span key={value} className="rounded-md border px-2 py-0.5 text-sm">
                          {value}
                        </span>
                      ))}
                    </span>
                  </Detail>
                ))}
              {colors.length > 0 && (
                <Detail label={colors.length === 1 ? "Color" : "Colors"} wide>
                  <span className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {colors.map((c) => (
                      <span key={c.name} className="flex items-center gap-1.5">
                        <Swatch hex={c.hex} /> {c.name}
                      </span>
                    ))}
                  </span>
                </Detail>
              )}
            </dl>

            {product.description && (
              <div className="mt-4">
                <h2 className="text-sm text-muted-foreground">Description</h2>
                <p className="mt-1 max-w-prose whitespace-pre-line">{product.description}</p>
              </div>
            )}
          </div>
        </div>
      </Card>

      <StatGrid>
        <StatCard icon={Boxes} tone="brand" label="Units in stock" value={number(units)}>
          {plural(variants.length, "SKU")}
        </StatCard>
        <StatCard
          icon={Wallet}
          tone="plain"
          label="Stock value"
          value={<MoneyList values={values} currency={marketplace.currency} whole />}
        >
          At selling price
        </StatCard>
        <StatCard
          icon={Coins}
          tone="brand"
          label="Revenue"
          value={<MoneyList values={current.revenue} currency={marketplace.currency} whole />}
        >
          {oneCurrency ? (
            <Change now={current.revenue[0]?.cents ?? 0} before={previous.revenue[0]?.cents ?? 0} days={days} />
          ) : (
            "Each currency on its own"
          )}
        </StatCard>
        <StatCard icon={Package} tone="plain" label="Units sold" value={number(current.units)}>
          <Change now={current.units} before={previous.units} days={days} />
        </StatCard>
        <StatCard
          icon={CircleX}
          tone={out ? "out" : low ? "low" : "plain"}
          label="To restock"
          value={number(low + out)}
        >
          {low + out ? `${number(out)} out, ${number(low)} low` : "Every SKU has enough"}
        </StatCard>
      </StatGrid>

      <VariantsTable product={product} usualCurrency={marketplace.currency} sold={sold} days={days} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ChartColumnIncreasing aria-hidden className="size-5 text-link" /> Units added and removed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <StockChart daily={daily} />
          </CardContent>
        </Card>
        <StockHistory movements={movements} limit={HISTORY} />
      </div>
    </>
  );
}

function Detail({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex items-baseline gap-4 border-b py-2.5 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="w-24 shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function marginRange(variants: Variant[]) {
  const margins = variants.map(marginPercent).filter((m) => m !== undefined);
  if (!margins.length) return <span className="font-normal text-muted-foreground">Add unit costs to see it</span>;
  const [low, high] = [Math.min(...margins), Math.max(...margins)];
  return low === high ? `${low}%` : `${low}% to ${high}%`;
}
