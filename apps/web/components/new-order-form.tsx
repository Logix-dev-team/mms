"use client";

import { Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { send, useSubmit } from "@/lib/client-api";
import { variantImage } from "@/lib/colors";
import { centsToText, money, number, parseMoney, parseQuantity, plural, variantName } from "@/lib/format";
import { orderTotal } from "@/lib/orders";
import type { ListedProduct, Order, Page, Variant } from "@/lib/types";
import { OrderFields, readOrderFields } from "./order-fields";
import { ErrorNote, Thumb } from "./shared";
import { StockCount } from "./stock";

type Line = { product: ListedProduct; variant: Variant; quantity: string; price: string };

export function NewOrderForm({ marketplaceId }: { marketplaceId: string }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [lines, setLines] = useState<Line[]>([]);
  const currency = lines[0]?.variant.currency;

  const change = (id: string, values: Partial<Pick<Line, "quantity" | "price">>) =>
    setLines(lines.map((l) => (l.variant.id === id ? { ...l, ...values } : l)));

  const readable = lines.flatMap((l) => {
    const [quantity, priceCents] = [parseQuantity(l.quantity), parseMoney(l.price)];
    return quantity === undefined || priceCents === undefined ? [] : [{ quantity, priceCents }];
  });

  function readItems() {
    if (!lines.length) throw new Error("Add at least one item.");
    return lines.map(({ variant, quantity: quantityText, price }) => {
      const quantity = parseQuantity(quantityText);
      if (!quantity) throw new Error(`Enter how many of ${variant.sku} were ordered, as a whole number.`);
      const priceCents = parseMoney(price);
      if (priceCents === undefined) throw new Error(`Enter a price for ${variant.sku}, like 19.99.`);
      return { variantId: variant.id, quantity, priceCents };
    });
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        run(async () => {
          const order = await send<Order>("POST", `/marketplaces/${marketplaceId}/orders`, {
            ...readOrderFields(form),
            items: readItems(),
          });
          router.push(`/portal/orders/${order.id}`);
          router.refresh();
        });
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {lines.length > 0 && (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead className="text-center">In stock</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Price ({currency})</TableHead>
                    <TableHead>
                      <span className="sr-only">Remove</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map(({ product, variant, quantity, price }) => (
                    <TableRow key={variant.id} className="hover:bg-transparent">
                      <TableCell>
                        <ItemLabel product={product} variant={variant} />
                      </TableCell>
                      <TableCell className="text-center">
                        <StockCount variant={variant} />
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`Quantity of ${variant.sku}`}
                          inputMode="numeric"
                          value={quantity}
                          aria-invalid={(parseQuantity(quantity) ?? 0) > variant.stock}
                          onChange={(e) => change(variant.id, { quantity: e.target.value })}
                          className="w-20 tabular-nums"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`Price of ${variant.sku}`}
                          inputMode="decimal"
                          value={price}
                          onChange={(e) => change(variant.id, { price: e.target.value })}
                          className="w-28 tabular-nums"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${variant.sku}`}
                          onClick={() => setLines(lines.filter((l) => l.variant.id !== variant.id))}
                        >
                          <X aria-hidden />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <ItemPicker
            marketplaceId={marketplaceId}
            currency={currency}
            chosen={lines.map((l) => l.variant.id)}
            onAdd={(product, variant) =>
              setLines([...lines, { product, variant, quantity: "1", price: centsToText(variant.priceCents) }])
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Order and customer</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderFields />
        </CardContent>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-t-xl sm:border-x">
        <ErrorNote>{error}</ErrorNote>
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm sm:mr-auto sm:w-auto" role="status">
            {currency ? (
              <>
                {plural(
                  readable.reduce((n, l) => n + l.quantity, 0),
                  "unit",
                )}
                , <strong className="tabular-nums">{money(orderTotal(readable), currency)}</strong> in total
              </>
            ) : (
              <span className="text-muted-foreground">Add the items that were ordered.</span>
            )}
          </p>
          <Button asChild variant="outline">
            <Link href="/portal/orders">Cancel</Link>
          </Button>
          <Button disabled={busy}>Add order</Button>
        </div>
      </div>
    </form>
  );
}

function ItemLabel({ product, variant }: Pick<Line, "product" | "variant">) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Thumb src={variantImage(product, variant)} name={product.name} className="size-10" />
      <div className="min-w-0">
        <p className="font-medium">{product.name}</p>
        <p className="text-sm text-muted-foreground">
          {[variantName(product, variant), variant.sku].filter(Boolean).join(", ")}
        </p>
      </div>
    </div>
  );
}

/** Searches the marketplace's products and lists each SKU to add. */
function ItemPicker({
  marketplaceId,
  currency,
  chosen,
  onAdd,
}: {
  marketplaceId: string;
  /** The currency of the items so far. An order can only have one. */
  currency?: string;
  chosen: string[];
  onAdd: (product: ListedProduct, variant: Variant) => void;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Page<ListedProduct>>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      const query = new URLSearchParams({ marketplace: marketplaceId, pageSize: "10", q: q.trim() });
      try {
        const page = await send<Page<ListedProduct>>("GET", `/products?${query}`);
        if (stale) return;
        setFound(page);
        setError(undefined);
      } catch (e) {
        if (!stale) setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q, marketplaceId]);

  const rows = found?.items.flatMap((product) => product.variants.map((variant) => ({ product, variant }))) ?? [];

  return (
    <div className="space-y-3">
      <InputGroup>
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Find items to add"
          placeholder="Find a product, SKU, color or size"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          // Enter here shouldn't save the order.
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      </InputGroup>
      <ErrorNote>{error}</ErrorNote>
      {found && !rows.length && (
        <p className="py-4 text-center text-muted-foreground">
          {q.trim() ? "No products match." : "This marketplace has no products yet."}
        </p>
      )}
      {rows.length > 0 && (
        <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border px-3">
          {rows.map(({ product, variant }) => {
            const added = chosen.includes(variant.id);
            const otherCurrency = currency !== undefined && variant.currency !== currency;
            return (
              <li key={variant.id} className="flex items-center gap-3 py-2">
                <div className="mr-auto min-w-0">
                  <ItemLabel product={product} variant={variant} />
                </div>
                <span className="text-sm whitespace-nowrap tabular-nums max-sm:hidden">
                  {money(variant.priceCents, variant.currency)}
                </span>
                <StockCount variant={variant} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Add ${variant.sku}`}
                  title={otherCurrency ? `This order is in ${currency}` : undefined}
                  disabled={added || otherCurrency || variant.stock === 0}
                  onClick={() => onAdd(product, variant)}
                >
                  {added ? (
                    "Added"
                  ) : (
                    <>
                      <Plus aria-hidden /> Add
                    </>
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {found && found.total > found.items.length && (
        <p className="text-sm text-muted-foreground">
          Showing {number(found.items.length)} of {plural(found.total, "product")}. Search to narrow it down.
        </p>
      )}
    </div>
  );
}
