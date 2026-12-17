"use client";

import { Layers, Package, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { send, useSubmit } from "@/lib/client-api";
import { commonColors, guessHex } from "@/lib/colors";
import { number, parseMoney, parseQuantity, plural } from "@/lib/format";
import type { Currency, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  addValues,
  combinations,
  MAX_VARIANTS,
  sizeRanges,
  suggestBaseSku,
  suggestSkus,
  valueKey,
  type ColorGroup,
  type Option,
} from "@/lib/variant-builder";
import { ColorCard } from "./color-card";
import { ImagePicker, SingleColorField, singleColorBody, useUploader, type SingleColor } from "./image-inputs";
import { PriceInput } from "./price-input";
import { ProductDetailsFields, readProductDetails } from "./product-details-fields";
import { Can, useSettings } from "./me-provider";
import { ErrorNote, FormField } from "./shared";
import { Swatch } from "./swatch";
import { AddValue, ValueTag } from "./value-picker";

/** What can be typed for one variant. Anything left alone follows its color, then the shared value. */
type Row = { sku: string; barcode: string; price: string; stock: string };

const COLOR = "Color";

export function NewProductForm({ marketplaceId, usualCurrency }: { marketplaceId: string; usualCurrency: Currency }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const uploader = useUploader();
  const settings = useSettings();
  const nextId = useRef(2);

  const [name, setName] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [currency, setCurrency] = useState(usualCurrency);
  const [typedSku, setTypedSku] = useState<string>();
  const [shared, setShared] = useState({ price: "", cost: "", stock: "0", lowStockAt: String(settings.lowStockAt), barcode: "" });

  const [varies, setVaries] = useState(true);
  const [single, setSingle] = useState<SingleColor>({ name: "" });
  const [allOptions, setAllOptions] = useState<Option[]>([{ id: 1, name: "Size", values: [] }]);
  const [colors, setColors] = useState<ColorGroup[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Partial<Row>>>({});
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());

  const baseSku = typedSku ?? suggestBaseSku(name);
  // An option without values isn't used, so a product can come in colors alone.
  const options = allOptions.filter((o) => o.values.length);
  const groups: (ColorGroup | undefined)[] = !varies ? [] : colors.length ? colors : options.length ? [undefined] : [];
  const combos = groups.flatMap((color) =>
    combinations(options.map((o) => o.values.filter((v) => !color?.off.includes(valueKey(o, v))))).map((values) => ({
      key: JSON.stringify([color?.id, ...options.map((o, i) => valueKey(o, values[i]))]),
      color,
      values,
    })),
  );
  const kept = combos.filter((c) => !removed.has(c.key));
  const tooMany = kept.length > MAX_VARIANTS;
  const skus = suggestSkus(
    baseSku,
    kept.map((c) => (c.color ? [c.color.name, ...c.values] : c.values)),
  );
  const rows = kept.map((c, i) => ({
    ...c,
    sku: skus[i],
    barcode: "",
    price: c.color?.price || shared.price,
    stock: c.color?.stock || shared.stock,
    ...overrides[c.key],
  }));
  const units = (list: typeof rows) => list.reduce((n, r) => n + (parseQuantity(r.stock) ?? 0), 0);
  const canRemoveRows = options.length > 1;

  const setSharedField = (field: keyof typeof shared) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setShared({ ...shared, [field]: e.target.value });
  const override = (key: string, field: keyof Row, value: string) =>
    setOverrides({ ...overrides, [key]: { ...overrides[key], [field]: value } });
  const changeOption = (id: number, change: Partial<Option>) =>
    setAllOptions((all) => all.map((o) => (o.id === id ? { ...o, ...change } : o)));
  const changeColor = (id: number, change: Partial<ColorGroup>) =>
    setColors((all) => all.map((c) => (c.id === id ? { ...c, ...change } : c)));

  function addColor(colorName: string) {
    const group = { id: nextId.current++, name: colorName, image: null, price: "", stock: "", off: [] };
    setColors((all) => [...all, group]);
  }

  /** Adds values to an option for one color, and switches them off for the others. */
  function addValueFor(color: ColorGroup, option: Option, text: string) {
    const values = addValues(option.values, text);
    const fresh = values.filter((v) => !option.values.includes(v)).map((v) => valueKey(option, v));
    // A value that was already listed is switched on instead.
    const typed = addValues([], text).map((v) => v.toLowerCase());
    const asked = option.values.filter((v) => typed.includes(v.toLowerCase())).map((v) => valueKey(option, v));
    changeOption(option.id, { values });
    setColors((all) =>
      all.map((c) => ({
        ...c,
        off: c.id === color.id ? c.off.filter((k) => !asked.includes(k)) : [...c.off, ...fresh],
      })),
    );
  }

  function removeValue(option: Option, value: string) {
    changeOption(option.id, { values: option.values.filter((v) => v !== value) });
    const key = valueKey(option, value);
    // Adding it back later starts with every color again.
    setColors((all) => all.map((c) => ({ ...c, off: c.off.filter((k) => k !== key) })));
  }

  function readVariants() {
    const costCents = shared.cost.trim() ? parseMoney(shared.cost) : null;
    if (costCents === undefined) throw new Error("Enter the cost as an amount, like 12.50.");
    const lowStockAt = parseQuantity(shared.lowStockAt);
    if (lowStockAt === undefined) throw new Error("Enter the low stock level as a whole number, up to 1,000,000.");

    const read = (row: Row, labels: string[], chosen: Record<string, string>) => {
      const label = labels.length ? ` for ${labels.join(" / ")}` : "";
      const priceCents = parseMoney(row.price);
      if (priceCents === undefined) throw new Error(`Enter a price${label}, like 19.99.`);
      const stock = parseQuantity(row.stock);
      if (stock === undefined) throw new Error(`Enter the opening stock${label} as a whole number, up to 1,000,000.`);
      const { sku, barcode } = row;
      return { sku, barcode, options: chosen, priceCents, currency, costCents, stock, lowStockAt };
    };

    if (!varies) return [read({ ...shared, sku: baseSku }, [], {})];

    if (!groups.length) throw new Error("Add a color or a size, or choose “One version”.");
    if (tooMany) throw new Error(`That makes ${rows.length} variants. The limit is ${MAX_VARIANTS}.`);
    if (options.some((o) => !o.name.trim())) throw new Error("Give each option a name, such as Size.");
    for (const color of colors) {
      if (!color.name.trim()) throw new Error("Give each color a name, or remove it.");
      if (!rows.some((r) => r.color === color)) {
        throw new Error(`Choose what ${color.name.trim()} comes in, or remove that color.`);
      }
    }
    if (!rows.length) throw new Error("Keep at least one variant.");
    return rows.map((row) => {
      const chosen = Object.fromEntries(options.map((o, i) => [o.name.trim(), row.values[i]]));
      const colorName = row.color?.name.trim();
      return read(
        row,
        colorName ? [colorName, ...row.values] : row.values,
        colorName ? { [COLOR]: colorName, ...chosen } : chosen,
      );
    });
  }

  function buildBody(form: FormData) {
    const variants = readVariants();
    const hasColors = varies && colors.length > 0;
    return {
      ...readProductDetails(form),
      name,
      images,
      colorOption: hasColors ? COLOR : null,
      colors: hasColors
        ? colors.map((c) => ({ name: c.name.trim(), hex: c.hex ?? guessHex(c.name), image: c.image }))
        : varies
          ? []
          : singleColorBody(single),
      optionNames: varies ? [...(hasColors ? [COLOR] : []), ...options.map((o) => o.name.trim())] : [],
      variants,
    };
  }

  const table = (list: typeof rows) => (
    <div className="overflow-hidden rounded-lg border">
      <Table className="min-w-2xl">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>{options.map((o) => o.name.trim() || "Option").join(" / ") || COLOR}</TableHead>
            <TableHead>SKU</TableHead>
            <TableHead>Barcode (EAN or UPC)</TableHead>
            <TableHead>Price ({currency})</TableHead>
            <TableHead>Opening stock</TableHead>
            {canRemoveRows && (
              <TableHead>
                <span className="sr-only">Remove</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.map((row) => {
            const short = row.values.join(" / ") || row.color?.name || "Unnamed";
            const label = row.values.length && row.color ? `${row.color.name} ${short}` : short;
            const input = (field: keyof Row, what: string, props?: React.ComponentProps<"input">) => (
              <TableCell className="py-2">
                <Input
                  aria-label={`${what} for ${label}`}
                  value={row[field]}
                  onChange={(e) => override(row.key, field, e.target.value)}
                  {...props}
                />
              </TableCell>
            );
            return (
              <TableRow key={row.key} className="hover:bg-transparent">
                <TableCell className="py-2 font-semibold whitespace-nowrap">{short}</TableCell>
                {input("sku", "SKU", { required: true, maxLength: 80, className: "min-w-44" })}
                {input("barcode", "Barcode", { maxLength: 200, placeholder: "Optional", className: "min-w-36" })}
                {input("price", "Price", { inputMode: "decimal", placeholder: "0.00", className: "w-24 tabular-nums" })}
                {input("stock", "Opening stock", { inputMode: "numeric", className: "w-24 tabular-nums" })}
                {canRemoveRows && (
                  <TableCell className="py-2 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${label}`}
                      onClick={() => setRemoved(new Set(removed).add(row.key))}
                    >
                      <X aria-hidden />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        run(async () => {
          const product = await send<Product>("POST", `/marketplaces/${marketplaceId}/products`, buildBody(form));
          router.push(`/portal/products/${product.id}`);
          router.refresh();
        });
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <FormField label="Product name">
            <Input required autoFocus maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <ImagePicker images={images} onChange={setImages} uploader={uploader} />
          <ProductDetailsFields />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How is it sold?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div role="radiogroup" aria-label="How is it sold?" className="grid gap-3 sm:grid-cols-2">
            <Choice
              icon={<Layers aria-hidden />}
              title="In colors or sizes"
              text="Such as a shirt in three colors, each with its own sizes."
              checked={varies}
              onChoose={() => setVaries(true)}
            />
            <Choice
              icon={<Package aria-hidden />}
              title="One version"
              text="Everyone who buys it gets the same thing."
              checked={!varies}
              onChoose={() => setVaries(false)}
            />
          </div>
          {!varies && (
            <div className="max-w-xs">
              <SingleColorField color={single} onChange={setSingle} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Price and stock</CardTitle>
          {varies && (
            <CardDescription>
              Every color and size starts with these. You can change them for a color, or for a single size, below.
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label={varies ? "SKU starts with" : "SKU"}>
            <Input required maxLength={60} value={baseSku} onChange={(e) => setTypedSku(e.target.value)} />
          </FormField>
          <PriceInput
            currency={currency}
            onCurrencyChange={setCurrency}
            value={shared.price}
            onChange={setSharedField("price")}
          />
          <Can do="sales.view">
            <FormField label={`Cost (${currency}, optional)`}>
              <Input
                inputMode="decimal"
                placeholder="0.00"
                value={shared.cost}
                onChange={setSharedField("cost")}
                className="tabular-nums"
              />
            </FormField>
          </Can>
          <FormField label={varies ? "Opening stock, each" : "Opening stock"}>
            <Input
              inputMode="numeric"
              value={shared.stock}
              onChange={setSharedField("stock")}
              className="tabular-nums"
            />
          </FormField>
          <FormField label="Mark as low at">
            <Input
              inputMode="numeric"
              value={shared.lowStockAt}
              onChange={setSharedField("lowStockAt")}
              className="tabular-nums"
            />
          </FormField>
          {!varies && (
            <FormField label="Barcode (optional)">
              <Input maxLength={200} value={shared.barcode} onChange={setSharedField("barcode")} />
            </FormField>
          )}
        </CardContent>
      </Card>

      {varies && (
        // Enter adds a value or moves on here. It shouldn't save a half-filled product.
        <div
          className="space-y-6"
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Sizes</CardTitle>
              <CardDescription>
                List every size you sell. Next, you choose which ones each color comes in. Skip this if it has no sizes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {allOptions.map((option) => (
                <div key={option.id} className="space-y-3 rounded-xl border p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      aria-label="Option name"
                      list="option-names"
                      placeholder="Such as Material"
                      maxLength={60}
                      value={option.name}
                      onChange={(e) => changeOption(option.id, { name: e.target.value })}
                      className="w-44 font-medium"
                    />
                    {/^sizes?$/i.test(option.name.trim()) &&
                      sizeRanges.map((range) => (
                        <Button
                          key={range.label}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            changeOption(option.id, { values: addValues(option.values, range.values.join()) })
                          }
                        >
                          <Plus aria-hidden /> {range.label}
                        </Button>
                      ))}
                    {allOptions.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="ml-auto text-destructive"
                        onClick={() => setAllOptions(allOptions.filter((o) => o !== option))}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {option.values.map((value) => (
                      <ValueTag key={value} value={value} onRemove={() => removeValue(option, value)} />
                    ))}
                    <AddValue
                      label={`Add to ${option.name || "this option"}`}
                      placeholder={/^sizes?$/i.test(option.name.trim()) ? "Add a size" : "Add a value"}
                      onAdd={(text) => changeOption(option.id, { values: addValues(option.values, text) })}
                    />
                    {option.values.length > 1 && (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => {
                          const keys = option.values.map((v) => valueKey(option, v));
                          changeOption(option.id, { values: [] });
                          setColors(colors.map((c) => ({ ...c, off: c.off.filter((k) => !keys.includes(k)) })));
                        }}
                      >
                        Clear all
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              <datalist id="option-names">
                {["Size", "Material", "Style", "Length", "Storage", "Pack size", "Fit"].map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              {/* The color takes one of a product's three options. */}
              {allOptions.length < 2 && (
                <Button
                  type="button"
                  variant="link"
                  className="px-0"
                  onClick={() => setAllOptions([...allOptions, { id: nextId.current++, name: "", values: [] }])}
                >
                  <Plus aria-hidden /> It also varies by something else, such as material
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Colors</CardTitle>
              <CardDescription>
                Each color has its own photo, sizes, price and stock. Skip this if it only varies by size.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {commonColors
                  .filter((c) => !colors.some((own) => own.name.trim().toLowerCase() === c.name.toLowerCase()))
                  .map((c) => (
                    <Button key={c.name} type="button" variant="outline" size="sm" onClick={() => addColor(c.name)}>
                      <Swatch hex={c.hex} className="size-3.5" /> {c.name}
                    </Button>
                  ))}
                <Button type="button" variant="outline" size="sm" onClick={() => addColor("")}>
                  <Plus aria-hidden /> Another color
                </Button>
              </div>

              {tooMany && <ErrorNote>{`That makes ${rows.length} variants. The limit is ${MAX_VARIANTS}.`}</ErrorNote>}
              {colors.map((color) => {
                const own = rows.filter((r) => r.color === color);
                return (
                  <ColorCard
                    key={color.id}
                    color={color}
                    options={options}
                    currency={currency}
                    shared={shared}
                    summary={`${plural(own.length, "variant")}, ${plural(units(own), "unit")}`}
                    uploader={uploader}
                    onChange={(change) => changeColor(color.id, change)}
                    onAddValue={(option, text) => addValueFor(color, option, text)}
                    onCopy={() =>
                      setColors([...colors, { ...color, id: nextId.current++, name: "", hex: undefined, image: null }])
                    }
                    onRemove={() => setColors(colors.filter((c) => c !== color))}
                  >
                    {own.length > 0 ? (
                      table(own)
                    ) : (
                      <p className="text-sm text-muted-foreground">Switch on at least one size for this color.</p>
                    )}
                  </ColorCard>
                );
              })}
              {!colors.length && rows.length > 0 && table(rows)}
              {removed.size > 0 && (
                <Button variant="link" type="button" className="px-0" onClick={() => setRemoved(new Set())}>
                  Bring back removed variants
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-t-xl sm:border-x">
        <ErrorNote>{error ?? uploader.error}</ErrorNote>
        <div className="flex flex-wrap items-center gap-2">
          {varies && (
            <p className="w-full text-sm sm:mr-auto sm:w-auto" role="status">
              {rows.length ? (
                <>
                  {colors.length > 0 && `${plural(colors.length, "color")}, `}
                  <strong>{plural(rows.length, "variant")}</strong>, {number(units(rows))} units in total
                </>
              ) : (
                <span className="text-muted-foreground">Add a color or a size to create variants.</span>
              )}
            </p>
          )}
          <Button asChild variant="outline">
            <Link href={`/portal/marketplaces/${marketplaceId}`}>Cancel</Link>
          </Button>
          <Button disabled={busy || uploader.uploading}>Add product</Button>
        </div>
      </div>
    </form>
  );
}

function Choice({
  icon,
  title,
  text,
  checked,
  onChoose,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  checked: boolean;
  onChoose: () => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 focus-within:ring-3 focus-within:ring-ring/50 [&_svg]:size-5 [&_svg]:shrink-0",
        checked ? "border-primary bg-accent" : "hover:bg-muted",
      )}
    >
      <input type="radio" name="varies" className="sr-only" checked={checked} onChange={onChoose} />
      <span className="mt-0.5 text-link">{icon}</span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="text-sm text-muted-foreground">{text}</span>
      </span>
    </label>
  );
}
