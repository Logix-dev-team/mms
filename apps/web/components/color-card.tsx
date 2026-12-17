"use client";

import { Copy, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { guessHex } from "@/lib/colors";
import { valueKey, type ColorGroup, type Option } from "@/lib/variant-builder";
import { ColorImage, type Uploader } from "./image-inputs";
import { FormField } from "./shared";
import { AddValue, ValueToggle } from "./value-picker";

/** One color of a new product: how it looks, what it comes in, and its rows as `children`. */
export function ColorCard({
  color,
  options,
  currency,
  shared,
  summary,
  uploader,
  onChange,
  onAddValue,
  onCopy,
  onRemove,
  children,
}: {
  color: ColorGroup;
  options: Option[];
  currency: string;
  /** What rows use when the color has no price or stock of its own. */
  shared: { price: string; stock: string };
  summary: string;
  uploader: Uploader;
  onChange: (change: Partial<ColorGroup>) => void;
  /** Adds a value that only this color comes in. */
  onAddValue: (option: Option, text: string) => void;
  onCopy: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const label = color.name.trim() || "this color";

  return (
    <section aria-label={label} className="overflow-hidden rounded-xl border">
      <div className="flex flex-wrap items-center gap-3 border-b bg-muted px-4 py-3">
        <input
          type="color"
          aria-label={`Shade of ${label}`}
          value={color.hex ?? guessHex(color.name)}
          onChange={(e) => onChange({ hex: e.target.value })}
          className="color-input"
        />
        <Input
          aria-label="Color name"
          placeholder="Color name"
          autoFocus={!color.name}
          maxLength={60}
          value={color.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className="w-44 bg-background font-medium"
        />
        <ColorImage color={{ ...color, name: label }} onChange={(image) => onChange({ image })} uploader={uploader} />
        <p className="text-sm text-muted-foreground">{summary}</p>
        <div className="ml-auto flex gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={onCopy}>
            <Copy aria-hidden /> Copy
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${label}`}
            title="Remove"
            className="text-destructive"
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {options.map((option) => (
          <fieldset key={option.id}>
            <legend className="mb-2 text-sm font-medium">
              {option.name.trim() || "Option"} for {label}
            </legend>
            <div className="flex flex-wrap items-center gap-2">
              {option.values.map((value) => {
                const key = valueKey(option, value);
                const on = !color.off.includes(key);
                return (
                  <ValueToggle
                    key={value}
                    value={value}
                    on={on}
                    onToggle={() => onChange({ off: on ? [...color.off, key] : color.off.filter((k) => k !== key) })}
                  />
                );
              })}
              <AddValue
                label={`Add to ${label} only`}
                placeholder="Only this color"
                onAdd={(text) => onAddValue(option, text)}
              />
            </div>
          </fieldset>
        ))}
        <div className="grid max-w-md grid-cols-2 gap-4">
          <FormField label={`Price for ${label} (${currency})`}>
            <Input
              inputMode="decimal"
              placeholder={shared.price || "0.00"}
              value={color.price}
              onChange={(e) => onChange({ price: e.target.value })}
              className="tabular-nums"
            />
          </FormField>
          <FormField label="Opening stock, each">
            <Input
              inputMode="numeric"
              placeholder={shared.stock || "0"}
              value={color.stock}
              onChange={(e) => onChange({ stock: e.target.value })}
              className="tabular-nums"
            />
          </FormField>
        </div>
        {children}
      </div>
    </section>
  );
}
