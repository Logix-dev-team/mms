"use client";

import { MoreHorizontal, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { centsToText, monthLabel, parseMoney } from "@/lib/format";
import type { Campaign, Currency, Marketplace } from "@/lib/types";
import { ChannelLogo } from "./channel";
import { useCan } from "./me-provider";
import { currencyChoices } from "./price-input";
import { DeleteButton, Dropdown, ErrorNote, FormField, Modal } from "./shared";

type Place = Pick<Marketplace, "id" | "name" | "channel" | "currency">;

export function AddCampaignButton({ marketplaces }: { marketplaces: Place[] }) {
  const can = useCan();
  const [open, setOpen] = useState(false);
  if (!can("ads.manage")) return null;
  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Add campaign
      </Button>
      {open && <AddCampaignDialog marketplaces={marketplaces} onClose={() => setOpen(false)} />}
    </>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/** This month and the ones around it, where a budget can start. */
function budgetMonths() {
  const now = new Date();
  return Array.from({ length: 13 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() + 1 - i, 1);
    const value = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
    return { value, label: monthLabel(value, true) };
  });
}
const thisMonth = () => budgetMonths()[1].value;

function BudgetFields({ currency, budget }: { currency: Currency; budget?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={`Monthly budget (${currency})`}>
        <Input
          name="budget"
          required
          inputMode="decimal"
          placeholder="0.00"
          defaultValue={budget === undefined ? "" : centsToText(budget)}
          className="tabular-nums"
        />
      </FormField>
      <FormField label="Starting" hint="Earlier months keep the budget they had.">
        <Dropdown name="month" choices={budgetMonths()} defaultValue={thisMonth()} />
      </FormField>
    </div>
  );
}

function readBudget(form: FormData) {
  const cents = parseMoney(String(form.get("budget")));
  if (cents === undefined) throw new Error("Enter the budget as an amount, like 5000.");
  return { cents, month: String(form.get("month")) };
}

function AddCampaignDialog({ marketplaces, onClose }: { marketplaces: Place[]; onClose: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [place, setPlace] = useState(marketplaces[0]);
  const [currency, setCurrency] = useState(place.currency);
  return (
    <Modal title="Add campaign" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          run(async () => {
            const body = { name: String(form.get("name")), currency, budget: readBudget(form) };
            await send("POST", `/marketplaces/${place.id}/campaigns`, body);
            router.refresh();
            toast.success(`${body.name.trim()} added`);
            onClose();
          });
        }}
      >
        <FormField label="Campaign name">
          <Input name="name" required maxLength={200} placeholder="Such as Core keywords" />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Marketplace">
            <Dropdown
              choices={marketplaces.map((m) => ({
                value: m.id,
                label: m.name,
                icon: <ChannelLogo channel={m.channel} />,
              }))}
              value={place.id}
              onValueChange={(id) => {
                const next = marketplaces.find((m) => m.id === id)!;
                setPlace(next);
                setCurrency(next.currency);
              }}
            />
          </FormField>
          <FormField label="Currency" hint="Can't be changed later.">
            <Dropdown choices={currencyChoices} value={currency} onValueChange={(c) => setCurrency(c as Currency)} />
          </FormField>
        </div>
        <BudgetFields currency={currency} />
        <Buttons busy={busy} error={error} label="Add campaign" onClose={onClose} />
      </form>
    </Modal>
  );
}

export function CampaignMenu({ campaign, currency }: { campaign: Campaign; currency: Currency }) {
  const router = useRouter();
  const can = useCan();
  const [dialog, setDialog] = useState<"results" | "edit">();
  if (!can("ads.manage")) return null;
  const close = () => setDialog(undefined);
  const paused = campaign.status === "paused";

  async function toggle() {
    try {
      await send("PATCH", `/campaigns/${campaign.id}`, { status: paused ? "active" : "paused" });
      router.refresh();
      toast.success(`${campaign.name} ${paused ? "resumed" : "paused"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${campaign.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => setDialog("results")}>Enter results</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("edit")}>Edit or set budget</DropdownMenuItem>
          <DropdownMenuItem onSelect={toggle}>{paused ? "Mark as active" : "Mark as paused"}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "results" && <ResultsDialog campaign={campaign} currency={currency} onClose={close} />}
      {dialog === "edit" && <EditCampaignDialog campaign={campaign} currency={currency} onClose={close} />}
    </>
  );
}

type Opened = { campaign: Campaign; currency: Currency; onClose: () => void };

function EditCampaignDialog({ campaign, currency, onClose }: Opened) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  return (
    <Modal title="Edit campaign" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          run(async () => {
            const budget = readBudget(form);
            const changed = budget.cents !== campaign.budget || budget.month !== thisMonth();
            await send("PATCH", `/campaigns/${campaign.id}`, {
              name: String(form.get("name")),
              ...(changed && { budget }),
            });
            router.refresh();
            onClose();
          });
        }}
      >
        <FormField label="Campaign name">
          <Input name="name" required maxLength={200} defaultValue={campaign.name} />
        </FormField>
        <BudgetFields currency={currency} budget={campaign.budget} />
        <Buttons busy={busy} error={error} label="Save changes" onClose={onClose} />
        <div className="border-t pt-3">
          <DeleteButton
            label="Delete campaign"
            confirm={`Delete ${campaign.name} with all its results and budgets? This can't be undone. To stop it and keep them, mark it as paused instead.`}
            disabled={busy}
            onDelete={() =>
              run(async () => {
                await send("DELETE", `/campaigns/${campaign.id}`);
                router.refresh();
                onClose();
              })
            }
          />
        </div>
      </form>
    </Modal>
  );
}

type Day = { spendCents: number; salesCents: number; clicks: number; conversions: number };
const noText = { spend: "", sales: "", clicks: "", conversions: "" };

/** Enters a day's figures. Choosing a day that already has some shows them, to be corrected. */
function ResultsDialog({ campaign, currency, onClose }: Opened) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  // en-CA writes dates the way a date input needs them.
  const [today] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [date, setDate] = useState(today);
  const [text, setText] = useState(noText);
  const [loadedDate, setLoadedDate] = useState<string>();
  const [loadError, setLoadError] = useState<string>();

  useEffect(() => {
    if (!date) return;
    let stale = false;
    send<Day>("GET", `/campaigns/${campaign.id}/days/${date}`).then(
      (day) => {
        if (stale) return;
        const any = day.spendCents || day.salesCents || day.clicks || day.conversions;
        setText(
          any
            ? {
                spend: centsToText(day.spendCents),
                sales: centsToText(day.salesCents),
                clicks: String(day.clicks),
                conversions: String(day.conversions),
              }
            : noText,
        );
        setLoadError(undefined);
        setLoadedDate(date);
      },
      (e: Error) => !stale && setLoadError(e.message),
    );
    return () => {
      stale = true;
    };
  }, [campaign.id, date]);

  // Nothing can be typed until the chosen day has loaded, or it would be overwritten.
  const loading = loadedDate !== date;
  const field = (key: keyof typeof noText, label: string, money = false) => (
    <FormField label={label}>
      <Input
        required
        disabled={loading}
        inputMode={money ? "decimal" : "numeric"}
        placeholder={money ? "0.00" : "0"}
        value={text[key]}
        onChange={(e) => setText({ ...text, [key]: e.target.value })}
        className="tabular-nums"
      />
    </FormField>
  );
  const whole = (value: string, what: string) => {
    if (!/^\d{1,9}$/.test(value.trim())) throw new Error(`Enter the ${what} as a whole number.`);
    return Number(value);
  };

  return (
    <Modal title={`Enter results: ${campaign.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const [spendCents, salesCents] = [parseMoney(text.spend), parseMoney(text.sales)];
            if (spendCents === undefined) throw new Error("Enter the ad spend as an amount, like 120.50.");
            if (salesCents === undefined) throw new Error("Enter the ad sales as an amount, like 480.");
            await send("PUT", `/campaigns/${campaign.id}/days/${date}`, {
              spendCents,
              salesCents,
              clicks: whole(text.clicks, "clicks"),
              conversions: whole(text.conversions, "conversions"),
            });
            router.refresh();
            toast.success("Results saved");
            onClose();
          });
        }}
      >
        <FormField label="Day" hint="Copy that day's figures from the marketplace's ad report.">
          <Input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("spend", `Ad spend (${currency})`, true)}
          {field("sales", `Ad sales (${currency})`, true)}
          {field("clicks", "Clicks")}
          {field("conversions", "Conversions")}
        </div>
        <Buttons busy={busy || loading} error={error ?? loadError} label="Save results" onClose={onClose} />
      </form>
    </Modal>
  );
}

function Buttons({
  busy,
  error,
  label,
  onClose,
}: {
  busy: boolean;
  error?: string;
  label: string;
  onClose: () => void;
}) {
  return (
    <>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-2 pt-1">
        <Button disabled={busy}>{label}</Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </>
  );
}
