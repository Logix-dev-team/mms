"use client";

import { ChartColumnIncreasing, Download, Megaphone, Package, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { send } from "@/lib/client-api";
import { downloadCsv } from "@/lib/csv";
import { useCan } from "./me-provider";

const reports = [
  { name: "sales", label: "Sales", text: "Each sale, with its revenue and profit", icon: ChartColumnIncreasing, needs: "sales.view" },
  { name: "orders", label: "Orders", text: "Each order, with its customer and total", icon: ShoppingCart, needs: "orders.view" },
  { name: "advertising", label: "Advertising", text: "Each campaign's results, day by day", icon: Megaphone, needs: "ads.view" },
  { name: "inventory", label: "Inventory", text: "Every SKU's stock and value, as of now", icon: Package, needs: "products.view" },
] as const;

/** `query` holds the page's period and marketplaces, which the files follow too. */
export function ReportDownloads({ query, days }: { query: string; days: number }) {
  const can = useCan();
  const shown = reports.filter((r) => can(r.needs));
  const [busy, setBusy] = useState<string>();

  async function download(name: string, label: string) {
    setBusy(name);
    try {
      const { columns, rows } = await send<{ columns: string[]; rows: (string | number)[][] }>(
        "GET",
        `/reports/${name}?${query}`,
      );
      if (!rows.length) {
        toast.info(name === "inventory" ? "There are no SKUs to download." : `${label}: nothing in the last ${days} days.`);
        return;
      }
      // en-CA writes dates as 2026-12-17, which sorts well.
      const today = new Date().toLocaleDateString("en-CA");
      downloadCsv(`${name}-${name === "inventory" ? "" : `${days}-days-to-`}${today}.csv`, [columns, ...rows]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(undefined);
    }
  }
  if (!shown.length) return <p className="text-muted-foreground">Your role can't see any of the reports.</p>;
  return (
    <ul className="divide-y">
      {shown.map(({ name, label, text, icon: Icon }) => (
        <li key={name} className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-link">
            <Icon className="size-5" />
          </span>
          <div className="mr-auto min-w-0">
            <p className="font-medium">{label}</p>
            <p className="text-[13px] text-muted-foreground">{text}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== undefined}
            aria-label={`Download ${label} as CSV`}
            onClick={() => download(name, label)}
          >
            <Download aria-hidden /> CSV
          </Button>
        </li>
      ))}
    </ul>
  );
}
