"use client";

import { ChartColumnIncreasing } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { compact, money, number } from "@/lib/format";
import type { Currency, Money } from "@/lib/types";
import { Dropdown } from "./shared";

const metrics = [
  { key: "revenue", label: "Revenue" },
  { key: "units", label: "Units sold" },
  { key: "sales", label: "Sales" },
] as const;

const MAX_BARS = 8;

export type Channel = { name: string; units: number; sales: number; revenue: Money[] };

/** Compares marketplaces by one measure at a time. Revenue is compared within one currency. */
export function ComparisonChart({ channels, currencies }: { channels: Channel[]; currencies: Currency[] }) {
  const [metric, setMetric] = useState<(typeof metrics)[number]["key"]>("revenue");
  const [picked, setPicked] = useState<Currency>();
  const currency = picked && currencies.includes(picked) ? picked : currencies[0];

  const rows = channels
    .map((c) => ({
      name: c.name,
      value: metric === "revenue" ? (c.revenue.find((r) => r.currency === currency)?.cents ?? 0) / 100 : c[metric],
    }))
    .toSorted((a, b) => b.value - a.value);
  const shown = rows.slice(0, MAX_BARS);
  const label = metrics.find((m) => m.key === metric)!.label;
  const text = (value: number, whole = false) =>
    metric === "revenue" && currency ? money(Math.round(value * 100), currency, whole) : number(value);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <ChartColumnIncreasing aria-hidden className="size-5 text-link" /> Marketplace comparison
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          {metric === "revenue" && currencies.length > 1 && (
            <Dropdown
              aria-label="Currency"
              className="w-24"
              choices={currencies.map((c) => ({ value: c, label: c }))}
              value={currency}
              onValueChange={(c) => setPicked(c as Currency)}
            />
          )}
          <div role="group" aria-label="Compare by" className="flex rounded-full border bg-background p-0.5">
            {metrics.map((m) => (
              <Button
                key={m.key}
                size="sm"
                variant={m.key === metric ? "default" : "ghost"}
                aria-pressed={m.key === metric}
                onClick={() => setMetric(m.key)}
              >
                {m.label}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {shown.every((r) => !r.value) ? (
          <p className="py-24 text-center text-muted-foreground">
            No sales in this period. Use &ldquo;Update stock&rdquo; on a product to record one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            {/* Each bar keeps room for its label; narrow screens scroll. */}
            <ChartContainer
              style={{ minWidth: shown.length * 88 + 48 }}
              config={{ value: { label, color: "var(--primary)" } }}
              className="aspect-auto h-80 w-full text-[13px]"
            >
              <BarChart data={shown} margin={{ top: 28, right: 4, left: 0 }} accessibilityLayer>
                <defs>
                  <linearGradient id="comparison-bar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#5ba8ff" />
                    <stop offset="1" stopColor="#2b80e6" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  interval={0}
                  tickFormatter={(name: string) => (name.length > 13 ? `${name.slice(0, 12)}…` : name)}
                />
                <YAxis
                  width={48}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={metric === "revenue"}
                  tickFormatter={compact}
                />
                <ChartTooltip
                  cursor={{ fill: "var(--muted)" }}
                  content={
                    <ChartTooltipContent
                      className="text-sm"
                      formatter={(value) => (
                        <span className="flex w-full justify-between gap-4">
                          {label} <strong className="tabular-nums">{text(Number(value))}</strong>
                        </span>
                      )}
                    />
                  }
                />
                <Bar
                  dataKey="value"
                  isAnimationActive={false}
                  fill="url(#comparison-bar)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={120}
                >
                  <LabelList
                    dataKey="value"
                    position="top"
                    offset={8}
                    formatter={(value) => text(Number(value), true)}
                    className="fill-foreground font-semibold"
                  />
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        )}
        {rows.length > MAX_BARS && (
          <p className="mt-2 text-sm text-muted-foreground">
            Showing the top {MAX_BARS} of {rows.length} marketplaces.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
