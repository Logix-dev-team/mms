"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { parseMoney, parseQuantity, plural } from "@/lib/format";
import { countryChoices, fromCountryChoice, toCountryChoice } from "@/lib/regions";
import { currencyChoices } from "./price-input";
import { useSettings } from "./me-provider";
import { Dropdown, ErrorNote, FormField } from "./shared";

/** Saves the fields that `read` takes from the form. */
function useSettingsForm(read: (form: FormData) => object) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(async () => {
      await send("PATCH", "/workspace", read(form));
      router.refresh();
      toast.success("Settings saved");
    });
  };
  return { busy, error, onSubmit };
}

export function DefaultsForm() {
  const settings = useSettings();
  const { busy, error, onSubmit } = useSettingsForm((form) => {
    const lowStockAt = parseQuantity(String(form.get("lowStockAt")));
    if (lowStockAt === undefined) throw new Error("Enter the low stock level as a whole number, up to 1,000,000.");
    return { currency: form.get("currency"), country: fromCountryChoice(String(form.get("country"))), lowStockAt };
  });
  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Currency" hint="For new marketplaces.">
            <Dropdown name="currency" choices={currencyChoices} defaultValue={settings.currency} />
          </FormField>
          <FormField label="Country" hint="For new orders.">
            <Dropdown name="country" choices={countryChoices} defaultValue={toCountryChoice(settings.country)} />
          </FormField>
          <FormField label="Mark as low at" hint="For new SKUs: units left when one needs restocking.">
            <Input
              name="lowStockAt"
              required
              inputMode="numeric"
              defaultValue={settings.lowStockAt}
              className="tabular-nums"
            />
          </FormField>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button className="w-fit" disabled={busy}>
          Save defaults
        </Button>
      </FieldGroup>
    </form>
  );
}

export function AdTargetForm() {
  const settings = useSettings();
  const [text, setText] = useState(String(settings.targetRoas / 100));
  const target = parseMoney(text);
  const valid = target !== undefined && target >= 100 && target <= 10_000;
  const { busy, error, onSubmit } = useSettingsForm(() => {
    if (!valid) throw new Error("Enter a target ROAS from 1 to 100, like 3 or 4.5.");
    return { targetRoas: target };
  });
  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <div className="sm:max-w-1/2 sm:pr-2.5">
          <FormField
            label="Target ROAS"
            hint={
              valid
                ? `At least ${target / 100} in ad sales for each 1 spent. That is an ACOS of ${+(10_000 / target).toFixed(1)}% or less.`
                : "Ad sales for each 1 spent on ads."
            }
          >
            <Input
              required
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="tabular-nums"
            />
          </FormField>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button className="w-fit" disabled={busy}>
          Save target
        </Button>
      </FieldGroup>
    </form>
  );
}

export function OtherSessions({ others }: { others: number }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  return (
    <div className="space-y-4">
      <p>
        {others
          ? `You're also signed in on ${plural(others, "other browser")} or device${others === 1 ? "" : "s"}.`
          : "You're only signed in here."}
      </p>
      <ErrorNote>{error}</ErrorNote>
      {others > 0 && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await send("DELETE", "/auth/sessions");
              router.refresh();
              toast.success("Signed out everywhere else");
            })
          }
        >
          Sign out everywhere else
        </Button>
      )}
    </div>
  );
}
