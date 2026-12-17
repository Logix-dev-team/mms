"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { variantColor, variantImage } from "@/lib/colors";
import { number, plural, stockLevel } from "@/lib/format";
import type { InventoryItem, InventorySummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCan } from "./me-provider";
import { MoveStockDialog } from "./move-stock";
import { Thumb } from "./shared";
import { StockLevelTag } from "./stock";
import { Swatch } from "./swatch";
import { StockDialog } from "./variants-table";

type Places = InventorySummary["places"];
type Listing = InventoryItem["listings"][number];

/** A row per SKU, with a column for each marketplace's stock of it. */
export function InventoryTable({ items, places }: { items: InventoryItem[]; places: Places }) {
  const mayChange = useCan()("stock.manage");
  return (
    // Tight, so that the usual four places fit without scrolling. With more, the menu stays in view.
    <Table className="[&_td]:px-1.5 [&_th]:px-1.5">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Product</TableHead>
          <TableHead>SKU</TableHead>
          <TableHead>Color</TableHead>
          <TableHead>Size</TableHead>
          <TableHead className="text-right">Total</TableHead>
          {places.map((p) => (
            <TableHead key={p.id} className="text-right whitespace-nowrap">
              {p.name}
            </TableHead>
          ))}
          <TableHead className="text-center">Status</TableHead>
          {mayChange && (
            <TableHead className="sticky right-0 bg-card">
              <span className="sr-only">Actions</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          // The places that share a SKU may describe it differently. One with a picture shows it best.
          const { product, variant } =
            item.listings.find((l) => variantImage(l.product, l.variant)) ?? item.listings[0];
          const color = variantColor(product, variant) ?? (product.colorOption ? undefined : product.colors[0]);
          const other = product.optionNames.filter((n) => n !== product.colorOption).map((n) => variant.options[n]);
          return (
            <TableRow key={item.key}>
              <TableCell>
                <div className="flex min-w-30 items-center gap-2">
                  <Thumb src={variantImage(product, variant)} name={product.name} className="size-10" />
                  <div>
                    <Link href={`/portal/products/${product.id}`} className="font-semibold hover:underline">
                      {product.name}
                    </Link>
                    {product.colors.length > 1 && (
                      <p className="text-[13px] text-muted-foreground">{plural(product.colors.length, "color")}</p>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell className="whitespace-nowrap">{variant.sku}</TableCell>
              <TableCell className="whitespace-nowrap">
                {color && (
                  <span className="flex items-center gap-2">
                    <Swatch hex={color.hex} className="size-4.5" /> {color.name}
                  </span>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap">{other.join(" / ")}</TableCell>
              <TableCell className="text-right font-bold tabular-nums">{number(item.units)}</TableCell>
              {places.map((p) => (
                <PlaceCell key={p.id} listing={item.listings.find((l) => l.product.marketplaceId === p.id)} />
              ))}
              <TableCell className="text-center">
                <StockLevelTag level={item.level} />
              </TableCell>
              {mayChange && (
                <TableCell className="sticky right-0 bg-card text-right">
                  <InventoryMenu item={item} places={places} />
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function PlaceCell({ listing }: { listing?: Listing }) {
  if (!listing) {
    return (
      <TableCell className="text-right text-muted-foreground" title="Not listed here">
        –<span className="sr-only">Not listed here</span>
      </TableCell>
    );
  }
  const level = stockLevel(listing.variant);
  return (
    <TableCell
      title={level === "ok" ? undefined : level === "low" ? "Low here" : "None here"}
      className={cn(
        "text-right tabular-nums",
        level === "low" && "font-semibold text-low-text",
        level === "out" && "font-semibold text-destructive",
      )}
    >
      {number(listing.variant.stock)}
    </TableCell>
  );
}

function InventoryMenu({ item, places }: { item: InventoryItem; places: Places }) {
  const [dialog, setDialog] = useState<"move" | Listing>();
  const close = () => setDialog(undefined);
  const placeName = (l: Listing) => places.find((p) => p.id === l.product.marketplaceId)?.name ?? "";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${item.listings[0].variant.sku}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => setDialog("move")}>Move stock</DropdownMenuItem>
          {item.listings.map((l) => (
            <DropdownMenuItem key={l.variant.id} onSelect={() => setDialog(l)}>
              Update stock in {placeName(l)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "move" && (
        <MoveStockDialog
          sku={item.listings[0].variant.sku}
          options={item.listings.map((l) => ({ id: l.variant.id, name: placeName(l), stock: l.variant.stock }))}
          onClose={close}
        />
      )}
      {typeof dialog === "object" && <StockDialog {...dialog} onClose={close} />}
    </>
  );
}
