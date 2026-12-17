"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { compact, money, monthLabel } from "@/lib/format";
import type { AdReport, Currency } from "@/lib/types";

const config = {
  budget: { label: "Budget", color: "#c3cbe6" },
  spend: { label: "Spend", color: "#3f5fd6" },
};

/** What was planned and what was spent in each month. Every bar has its value, so it needs no table. */
export function BudgetChart({ months, currency }: { months: AdReport["months"]; currency: Currency }) {
  const rows = months.map((m) => ({ ...m, label: monthLabel(m.month) }));
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full text-[13px]">
      <BarChart data={rows} margin={{ top: 20, right: 4, left: 0 }} barGap={2} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={(cents) => compact(cents / 100)} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              className="text-sm"
              formatter={(value, name) => (
                <span className="flex w-full items-center gap-2">
                  <span className="size-2.5 rounded-[2px]" style={{ background: `var(--color-${name})` }} />
                  {config[name as keyof typeof config].label}
                  <strong className="ml-auto pl-3 tabular-nums">{money(Number(value), currency)}</strong>
                </span>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {(["budget", "spend"] as const).map((key) => (
          <Bar
            key={key}
            dataKey={key}
            isAnimationActive={false}
            fill={`var(--color-${key})`}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
          >
            <LabelList
              dataKey={key}
              position="top"
              className="fill-foreground text-[12px] font-semibold"
              formatter={(cents) => (Number(cents) ? compact(Number(cents) / 100) : "")}
            />
          </Bar>
        ))}
      </BarChart>
    </ChartContainer>
  );
}

/** A ring that fills up as the budget is used. Once that is over, it is full and red. */
export function BudgetRing({ budget, spend }: { budget: number; spend: number }) {
  const over = spend > budget;
  const used = budget ? Math.min(spend / budget, 1) : over ? 1 : 0;
  return (
    <div className="relative size-44 shrink-0">
      <ChartContainer config={{}} className="aspect-square size-full" aria-hidden>
        <PieChart>
          <Pie
            data={[
              { value: used, fill: over ? "var(--destructive)" : config.spend.color },
              { value: 1 - used, fill: "var(--secondary)" },
            ].filter((s) => s.value)}
            dataKey="value"
            innerRadius="82%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            stroke="none"
            isAnimationActive={false}
          />
        </PieChart>
      </ChartContainer>
      <p className="pointer-events-none absolute inset-0 grid place-content-center text-center">
        <strong className="text-2xl leading-tight tabular-nums">
          {budget ? `${Math.round((spend / budget) * 100)}%` : "–"}
        </strong>
        <span className="text-[13px] text-muted-foreground">{budget ? "budget used" : "no budget set"}</span>
      </p>
    </div>
  );
}
