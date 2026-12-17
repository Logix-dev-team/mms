"use client";

import { PackagePlus, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { send, useSubmit } from "@/lib/client-api";
import { findColor, guessHex, productColors, variantColor, variantImage } from "@/lib/colors";
import { centsToText, marginPercent, money, number, parseMoney, parseQuantity, variantName } from "@/lib/format";
import type { Currency, Product, ProductSummary, Reason, Variant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PriceInput } from "./price-input";
import { StockCount } from "./stock";
import { ColorRow, useUploader } from "./image-inputs";
import { Swatch } from "./swatch";
import { Can, useCan, useSettings } from "./me-provider";
import { DeleteButton, Dropdown, Modal, ErrorNote, FormField, Thumb } from "./shared";

type OpenDialog = { kind: "stock" | "edit"; variant: Variant } | { kind: "add" };

/** A product's variants. `sold` is the units sold of each in the last `days` days. */
export function VariantsTable({
  product,
  usualCurrency,
  sold,
  days,
}: {
  product: Product;
  usualCurrency: Currency;
  sold: Record<string, number>;
  days: number;
}) {
  const can = useCan();
  const seesCosts = can("sales.view");
  const [dialog, setDialog] = useState<OpenDialog>();
  const [pickedColor, setPickedColor] = useState<string>();
  const close = () => setDialog(undefined);
  const hasOptions = product.optionNames.length > 0;
  const { colorOption } = product;
  const colors = colorOption ? productColors(product, product.variants) : [];
  // A color can disappear while it is picked, when its last variant is deleted.
  const color = colors.find((c) => c.name === pickedColor);
  const shown = color
    ? product.variants.filter((v) => variantColor(product, v)?.name.toLowerCase() === color.name.toLowerCase())
    : product.variants;
  // The color comes first, as it does in the product list.
  const options = product.optionNames.toSorted((a, b) => Number(b === colorOption) - Number(a === colorOption));

  return (
    <Card className="gap-4 pb-2">
      <CardHeader className="flex items-center justify-between gap-3">
        <CardTitle>{hasOptions ? "Variants" : "Stock and price"}</CardTitle>
        {hasOptions && can("products.manage") && (
          <Button variant="outline" onClick={() => setDialog({ kind: "add" })}>
            <Plus aria-hidden /> Add variant
          </Button>
        )}
      </CardHeader>
      {colors.length > 1 && (
        <div role="group" aria-label="Show variants in" className="flex flex-wrap gap-2 px-5">
          <ColorChip active={!color} onClick={() => setPickedColor(undefined)}>
            All colors ({product.variants.length})
          </ColorChip>
          {colors.map((c) => (
            <ColorChip key={c.name} active={c === color} onClick={() => setPickedColor(c.name)}>
              <Swatch hex={c.hex} className="size-3.5" /> {c.name}
            </ColorChip>
          ))}
        </div>
      )}
      <div className="px-2">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {options.map((name) => (
                <TableHead key={name}>{name}</TableHead>
              ))}
              <TableHead>SKU</TableHead>
              <TableHead className="text-center">In stock</TableHead>
              <TableHead className="text-right">Low at</TableHead>
              <TableHead className="text-right">Sold, {days} days</TableHead>
              {seesCosts && <TableHead className="text-right">Unit cost</TableHead>}
              <TableHead className="text-right">Selling price</TableHead>
              {seesCosts && <TableHead className="text-right">Margin</TableHead>}
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((variant) => {
              const label = variantName(product, variant) || product.name;
              const margin = marginPercent(variant);
              return (
                <TableRow key={variant.id}>
                  {options.map((name) => (
                    <TableCell key={name} className="font-medium whitespace-nowrap">
                      {name === colorOption ? (
                        <span className="flex items-center gap-2.5">
                          {variantColor(product, variant)?.image && (
                            <Thumb src={variantImage(product, variant)} name={label} className="size-10" />
                          )}
                          <Swatch hex={variantColor(product, variant)?.hex} className="size-4.5" />
                          {variant.options[name]}
                        </span>
                      ) : (
                        variant.options[name]
                      )}
                    </TableCell>
                  ))}
                  <TableCell className="whitespace-nowrap">
                    {variant.sku}
                    {variant.barcode && (
                      <span className="block text-[13px] text-muted-foreground">{variant.barcode}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <StockCount variant={variant} />
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {number(variant.lowStockAt)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{number(sold[variant.id] ?? 0)}</TableCell>
                  {seesCosts && (
                    <TableCell className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                      {variant.costCents === null ? "Not set" : money(variant.costCents, variant.currency)}
                    </TableCell>
                  )}
                  <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                    {money(variant.priceCents, variant.currency)}
                  </TableCell>
                  {seesCosts && (
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        margin === undefined ? "text-muted-foreground" : margin < 0 && "font-medium text-destructive",
                      )}
                    >
                      {margin === undefined ? "–" : `${margin}%`}
                    </TableCell>
                  )}
                  <TableCell className="right-0 max-lg:sticky max-lg:bg-card">
                    <div className="flex justify-end gap-1">
                      {can("stock.manage") && (
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Update stock for ${label}`}
                          onClick={() => setDialog({ kind: "stock", variant })}
                        >
                          <PackagePlus aria-hidden /> <span className="max-sm:hidden">Update stock</span>
                        </Button>
                      )}
                      {can("products.manage") && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${label}`}
                          title="Edit"
                          onClick={() => setDialog({ kind: "edit", variant })}
                        >
                          <Pencil aria-hidden />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {dialog?.kind === "stock" && <StockDialog product={product} variant={dialog.variant} onClose={close} />}
      {dialog?.kind === "edit" && (
        <VariantDialog product={product} variant={dialog.variant} usualCurrency={usualCurrency} onClose={close} />
      )}
      {dialog?.kind === "add" && <VariantDialog product={product} usualCurrency={usualCurrency} onClose={close} />}
    </Card>
  );
}

function ColorChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={onClick}>
      {children}
    </Button>
  );
}

const reasons: { value: Exclude<Reason, "initial" | "cancelled" | "transferred">; label: string; sign: 1 | -1 | 0 }[] = [
  { value: "received", label: "Received from supplier", sign: 1 },
  { value: "sold", label: "Sold", sign: -1 },
  { value: "returned", label: "Returned by customer", sign: 1 },
  { value: "damaged", label: "Damaged or lost", sign: -1 },
  { value: "correction", label: "Counted the shelf", sign: 0 },
];

export function StockDialog({
  product,
  variant,
  onClose,
}: {
  product: ProductSummary;
  variant: Variant;
  onClose: () => void;
}) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [reason, setReason] = useState(reasons[0]);
  const [quantityText, setQuantityText] = useState("");
  const [note, setNote] = useState("");

  const quantity = parseQuantity(quantityText);
  const counting = reason.sign === 0;
  const delta = quantity === undefined ? undefined : counting ? quantity - variant.stock : quantity * reason.sign;
  const after = delta === undefined ? undefined : variant.stock + delta;

  function save() {
    return run(async () => {
      if (delta === undefined) throw new Error("Enter a whole number, up to 1,000,000.");
      if (delta === 0) {
        throw new Error(
          counting ? "That matches the current stock, so there's nothing to change." : "Enter at least 1.",
        );
      }
      await send("POST", `/variants/${variant.id}/stock`, { delta, reason: reason.value, note });
      router.refresh();
      toast.success(`${variantName(product, variant) || product.name}: ${number(variant.stock + delta)} in stock`);
      onClose();
    });
  }

  return (
    <Modal title={`Update stock: ${variantName(product, variant) || product.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <FormField label="What happened">
          <Dropdown
            choices={reasons}
            value={reason.value}
            onValueChange={(value) => setReason(reasons.find((r) => r.value === value)!)}
          />
        </FormField>
        <FormField label={counting ? "Units counted" : "Units"}>
          <Input
            required
            inputMode="numeric"
            value={quantityText}
            onChange={(e) => setQuantityText(e.target.value)}
            className="tabular-nums"
          />
        </FormField>
        <FormField label="Note (optional)">
          <Input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormField>
        <p className="text-sm tabular-nums" aria-live="polite">
          {number(variant.stock)} in stock now
          {after !== undefined &&
            (after < 0 ? (
              <span className="text-destructive">, not enough to remove {number(-delta!)}</span>
            ) : (
              <>
                , <strong>{number(after)} after this</strong>
              </>
            ))}
        </p>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy || (after !== undefined && after < 0)}>Update stock</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Adds a variant, or edits the one it is given. */
export function VariantDialog({
  product,
  variant,
  usualCurrency,
  onClose,
}: {
  product: Product;
  variant?: Variant;
  usualCurrency: Currency;
  onClose: () => void;
}) {
  const router = useRouter();
  const settings = useSettings();
  const { busy, error, run } = useSubmit();
  const uploader = useUploader();
  // A new variant most likely shares the currency of the ones beside it.
  const [currency, setCurrency] = useState(variant?.currency ?? product.variants[0]?.currency ?? usualCurrency);
  const [colorName, setColorName] = useState("");
  const [look, setLook] = useState<{ hex?: string; image: string | null }>({ image: null });
  const newColor = colorName.trim() && !findColor(product.colors, colorName.trim()) ? colorName.trim() : undefined;
  const newLook = newColor && { hex: look.hex ?? guessHex(newColor), image: look.image };

  function save(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "").trim();
    return run(async () => {
      const priceCents = parseMoney(text("price"));
      if (priceCents === undefined) throw new Error("Enter a price, like 19.99.");
      const costCents = text("cost") ? parseMoney(text("cost")) : null;
      if (costCents === undefined) throw new Error("Enter the cost as an amount, like 12.50.");
      const lowStockAt = parseQuantity(text("lowStockAt"));
      if (lowStockAt === undefined) throw new Error("Enter the low stock level as a whole number, up to 1,000,000.");
      const body = { sku: text("sku"), barcode: text("barcode"), priceCents, currency, costCents, lowStockAt };

      if (variant) {
        await send("PATCH", `/variants/${variant.id}`, body);
      } else {
        const stock = parseQuantity(text("stock"));
        if (stock === undefined) throw new Error("Enter the opening stock as a whole number, up to 1,000,000.");
        const options = Object.fromEntries(product.optionNames.map((name, i) => [name, text(`option-${i}`)]));
        await send("POST", `/products/${product.id}/variants`, {
          ...body,
          stock,
          options,
          color: newLook || undefined,
        });
      }
      router.refresh();
      onClose();
    });
  }

  return (
    <Modal title={variant ? `Edit ${variantName(product, variant) || product.name}` : "Add variant"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save(new FormData(e.currentTarget));
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {!variant &&
            product.optionNames.map((name, i) => (
              <FormField key={name} label={name}>
                {name === product.colorOption ? (
                  <Input
                    name={`option-${i}`}
                    required
                    maxLength={60}
                    list="product-colors"
                    value={colorName}
                    onChange={(e) => setColorName(e.target.value)}
                  />
                ) : (
                  <Input name={`option-${i}`} required maxLength={60} />
                )}
              </FormField>
            ))}
          {!variant && (
            <datalist id="product-colors">
              {product.colors.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          )}
          {newColor && newLook && (
            <div className="sm:col-span-2">
              <ColorRow
                color={{ name: newColor, ...newLook }}
                uploader={uploader}
                onChange={({ hex, image }) => setLook({ hex, image })}
              />
            </div>
          )}
          <FormField label="SKU">
            <Input name="sku" required maxLength={80} defaultValue={variant?.sku} />
          </FormField>
          <FormField label="Barcode (optional)">
            <Input name="barcode" maxLength={200} defaultValue={variant?.barcode} />
          </FormField>
          <PriceInput
            currency={currency}
            onCurrencyChange={setCurrency}
            name="price"
            required
            defaultValue={variant && centsToText(variant.priceCents)}
          />
          <Can do="sales.view">
            <FormField label={`Cost (${currency}, optional)`}>
              <Input
                name="cost"
                inputMode="decimal"
                placeholder="0.00"
                defaultValue={variant && centsToText(variant.costCents)}
                className="tabular-nums"
              />
            </FormField>
          </Can>
          {!variant && (
            <FormField label="Opening stock">
              <Input name="stock" required inputMode="numeric" defaultValue="0" className="tabular-nums" />
            </FormField>
          )}
          <FormField label="Mark as low at">
            <Input
              name="lowStockAt"
              required
              inputMode="numeric"
              defaultValue={variant?.lowStockAt ?? settings.lowStockAt}
              className="tabular-nums"
            />
          </FormField>
        </div>
        <ErrorNote>{error ?? uploader.error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy || uploader.uploading}>{variant ? "Save changes" : "Add variant"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {variant && product.variants.length > 1 && (
          <div className="border-t pt-3">
            <DeleteButton
              label="Delete variant"
              confirm={`Delete ${variant.sku} and its stock history? This can't be undone.`}
              disabled={busy}
              onDelete={() =>
                run(async () => {
                  await send("DELETE", `/variants/${variant.id}`);
                  router.refresh();
                  onClose();
                })
              }
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
