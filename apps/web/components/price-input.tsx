import type { ComponentProps } from "react";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { currencies, type Currency } from "@/lib/types";
import { Dropdown } from "./shared";

export const currencyChoices = currencies.map((c) => ({ value: c, label: c }));

/** An amount with a dropdown for its currency. */
export function PriceInput({
  currency,
  onCurrencyChange,
  ...input
}: { currency: Currency; onCurrencyChange: (currency: Currency) => void } & ComponentProps<"input">) {
  return (
    <FieldSet className="gap-0">
      <FieldLegend variant="label" className="mb-2 leading-snug">
        Price
      </FieldLegend>
      <div className="flex">
        <Dropdown
          aria-label="Currency"
          choices={currencyChoices}
          value={currency}
          onValueChange={(c) => onCurrencyChange(c as Currency)}
          className="w-22 shrink-0 rounded-r-none bg-muted font-medium focus-visible:z-1"
        />
        <Input
          aria-label="Price"
          inputMode="decimal"
          placeholder="0.00"
          className="-ml-px rounded-l-none tabular-nums focus-visible:z-1"
          {...input}
        />
      </div>
    </FieldSet>
  );
}
