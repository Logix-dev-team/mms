"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { countryChoices, fromCountryChoice, toCountryChoice } from "@/lib/regions";
import type { Order } from "@/lib/types";
import { useSettings } from "./me-provider";
import { Dropdown, FormField } from "./shared";

/** Everything about an order besides its items. Read it back with readOrderFields. */
export function OrderFields({ order }: { order?: Omit<Order, "items"> }) {
  const settings = useSettings();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <FormField label="Order number (optional)" hint="The one the marketplace gave it, such as NT-100458.">
          <Input name="reference" maxLength={200} defaultValue={order?.reference} />
        </FormField>
      </div>
      <FormField label="Customer (optional)">
        <Input name="customerName" maxLength={200} autoComplete="off" defaultValue={order?.customerName} />
      </FormField>
      <FormField label="Phone (optional)">
        <Input name="customerPhone" type="tel" maxLength={200} autoComplete="off" defaultValue={order?.customerPhone} />
      </FormField>
      <FormField label="Country">
        <Dropdown name="country" choices={countryChoices} defaultValue={toCountryChoice(order ? order.country : settings.country)} />
      </FormField>
      <FormField label="City">
        <Input name="city" maxLength={200} autoComplete="off" defaultValue={order?.city} />
      </FormField>
      <div className="space-y-4 sm:col-span-2">
        <FormField label="Address (optional)">
          <Textarea name="address" rows={2} maxLength={1000} defaultValue={order?.address} />
        </FormField>
        <FormField label="Note (optional)">
          <Textarea name="note" rows={2} maxLength={5000} defaultValue={order?.note} />
        </FormField>
      </div>
    </div>
  );
}

export function readOrderFields(form: FormData) {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  return {
    reference: text("reference"),
    customerName: text("customerName"),
    customerPhone: text("customerPhone"),
    country: fromCountryChoice(text("country")),
    city: text("city"),
    address: text("address"),
    note: text("note"),
  };
}
