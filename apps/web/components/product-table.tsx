"use client";

import { Check, CircleMinus, Download } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mainImage, productColors, variantColor } from "@/lib/colors";
import { downloadCsv } from "@/lib/csv";
import { centsToText, money, plural } from "@/lib/format";
import type { ListedProduct, Marketplace } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChannelLogo } from "./channel";
import { Thumb } from "./shared";
import { StatusTag, StockCount } from "./stock";
import { Swatch } from "./swatch";
import { useCan } from "./me-provider";
import { VariantMenu } from "./variant-menu";

const MAX_ROWS = 5;

type Listed = ListedProduct["variants"][number];

// Everything a SKU varies by besides its color, which has a column of its own.
const otherOptions = (p: ListedProduct) => p.optionNames.filter((name) => name !== p.colorOption);
const otherValues = (p: ListedProduct, v: Listed) =>
  otherOptions(p)
    .map((name) => v.options[name])
    .join(" / ");

function colorOf(product: ListedProduct, variant: Listed) {
  return variantColor(product, variant) ?? productColors(product, product.variants)[0];
}

/** "9 colors • 5 sizes", or the number of SKUs when they vary by something else. */
function summary(product: ListedProduct) {
  const colors = productColors(product, product.variants).length;
  const [other, ...rest] = otherOptions(product);
  const bySize = other?.toLowerCase() === "size" && !rest.length;
  const last = bySize
    ? plural(new Set(product.variants.map((v) => v.options[other])).size, "size")
    : plural(product.variants.length, "SKU");
  return colors ? `${plural(colors, "color")} • ${last}` : last;
}

/** Products with a row per SKU. Give `marketplaces` to show where each one is listed. */
export function ProductTable({ items, marketplaces }: { items: ListedProduct[]; marketplaces?: Marketplace[] }) {
  const seesCosts = useCan()("sales.view");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const groups = items.map((product) => {
    const matching = product.variants.filter((v) => v.matches);
    const shown = expanded.has(product.id) ? matching : matching.slice(0, MAX_ROWS);
    return { product, shown, more: matching.length - shown.length };
  });
  const rows = groups.flatMap(({ product, shown }) => shown.map((variant) => ({ product, variant })));
  // Rows that have since been filtered out or deleted no longer count.
  const chosen = rows.filter((r) => selected.has(r.variant.id));

  const others = [...new Set(items.flatMap(otherOptions))];
  const currencies = new Set(rows.map((r) => r.variant.currency));
  // One currency goes in the heading. Several have to be shown on each price.
  const currency = currencies.size === 1 ? [...currencies][0] : undefined;
  const price = (cents: number, v: Listed) =>
    currency ? money(cents, currency).replace(/^[^\d]+/, "") : money(cents, v.currency);
  const suffix = currency ? ` (${currency})` : "";

  function toggle(id: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
  }

  function exportChosen() {
    downloadCsv("products.csv", [
      [
        "Product",
        "SKU",
        "Color",
        others.length === 1 ? others[0] : "Options",
        "Marketplace",
        "Stock",
        "Currency",
        ...(seesCosts ? ["Unit cost"] : []),
        "Selling price",
      ],
      ...chosen.map(({ product, variant }) => [
        product.name,
        variant.sku,
        colorOf(product, variant)?.name ?? "",
        otherValues(product, variant),
        product.marketplace.name,
        variant.stock,
        variant.currency,
        ...(seesCosts ? [centsToText(variant.costCents)] : []),
        centsToText(variant.priceCents),
      ]),
    ]);
  }

  return (
    <>
      {chosen.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-accent px-4 py-2">
          <p className="mr-auto font-medium" role="status">
            {plural(chosen.length, "SKU")} selected
          </p>
          <Button size="sm" onClick={exportChosen}>
            <Download aria-hidden /> Export CSV
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      )}
      <Card className="mt-4 p-0">
        <Table className="min-w-4xl">
          <TableHeader>
            <TableRow className="hover:bg-transparent [&>th]:h-12">
              <TableHead className="w-10 pl-5">
                <Checkbox
                  aria-label="Select every SKU shown"
                  checked={chosen.length === rows.length ? true : chosen.length ? "indeterminate" : false}
                  onCheckedChange={(on) => setSelected(new Set(on ? rows.map((r) => r.variant.id) : []))}
                />
              </TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="pl-4">SKU</TableHead>
              <TableHead>Color</TableHead>
              {others.length > 0 && <TableHead>{others.length === 1 ? others[0] : "Options"}</TableHead>}
              {marketplaces && <TableHead className="border-l pl-4">Marketplace listing</TableHead>}
              <TableHead className="text-center">Stock</TableHead>
              {seesCosts && (
                <TableHead className="w-24 text-center leading-tight whitespace-normal">Unit cost{suffix}</TableHead>
              )}
              <TableHead className="w-28 text-center leading-tight whitespace-normal">Selling price{suffix}</TableHead>
              <TableHead className="sticky right-0 w-12 bg-card">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map(({ product, shown, more }) => (
              <Fragment key={product.id}>
                {shown.map((variant, i) => {
                  const color = colorOf(product, variant);
                  return (
                    <TableRow key={variant.id} className="hover:bg-transparent">
                      <TableCell className="pl-5">
                        <Checkbox
                          aria-label={`Select ${variant.sku}`}
                          checked={selected.has(variant.id)}
                          onCheckedChange={(on) => toggle(variant.id, on === true)}
                        />
                      </TableCell>
                      {i === 0 && (
                        <TableCell rowSpan={shown.length} className="border-r">
                          <div className="flex min-w-44 items-center gap-3">
                            <Thumb src={mainImage(product)} name={product.name} className="size-16" />
                            <div>
                              <Link href={`/portal/products/${product.id}`} className="font-semibold hover:underline">
                                {product.name}
                              </Link>
                              <p className="text-[13px] whitespace-nowrap text-muted-foreground">{summary(product)}</p>
                              {product.status !== "active" && <StatusTag status={product.status} />}
                            </div>
                          </div>
                        </TableCell>
                      )}
                      <TableCell className="pl-4 whitespace-nowrap">{variant.sku}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {color && (
                          <span className="flex items-center gap-2">
                            <Swatch hex={color.hex} className="size-5" /> {color.name}
                          </span>
                        )}
                      </TableCell>
                      {others.length > 0 && <TableCell>{otherValues(product, variant)}</TableCell>}
                      {marketplaces && (
                        <TableCell className="border-l pl-4">
                          <ListedOn marketplaces={marketplaces} id={product.marketplace.id} />
                        </TableCell>
                      )}
                      <TableCell className="text-center">
                        <StockCount variant={variant} />
                      </TableCell>
                      {seesCosts && (
                        <TableCell className="text-center whitespace-nowrap tabular-nums">
                          {variant.costCents === null ? (
                            <span className="text-muted-foreground">Not set</span>
                          ) : (
                            price(variant.costCents, variant)
                          )}
                        </TableCell>
                      )}
                      <TableCell className="text-center whitespace-nowrap tabular-nums">
                        {price(variant.priceCents, variant)}
                      </TableCell>
                      <TableCell className="right-0 pr-3 text-right max-lg:sticky max-lg:bg-card">
                        <VariantMenu product={product} variant={variant} />
                      </TableCell>
                    </TableRow>
                  );
                })}
                {more > 0 && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={10} className="py-1 text-center">
                      <Button
                        variant="link"
                        size="sm"
                        className="text-link"
                        onClick={() => setExpanded(new Set(expanded).add(product.id))}
                      >
                        Show {more} more of {product.name}
                      </Button>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

/** Every marketplace's logo, ticked where the product is listed. Names show on hover. */
function ListedOn({ marketplaces, id }: { marketplaces: Marketplace[]; id: string }) {
  return (
    <ul className="flex gap-1.5">
      {marketplaces.map((m) => {
        const listed = m.id === id;
        const label = listed ? `Listed on ${m.name}` : `Not listed on ${m.name}`;
        return (
          <li
            key={m.id}
            title={label}
            className={cn(
              "flex items-center gap-1 rounded-lg border px-1.5 py-1",
              listed ? "border-ok/20 bg-ok-soft" : "bg-card",
            )}
          >
            <ChannelLogo channel={m.channel} />
            {listed ? (
              <Check aria-hidden className="size-4.5 text-ok" strokeWidth={3} />
            ) : (
              <CircleMinus aria-hidden className="size-4.5 text-muted-foreground" strokeWidth={1.5} />
            )}
            <span className="sr-only">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
