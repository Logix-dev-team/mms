"use client";

import { Area, AreaChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { compact, dayLabel, money } from "@/lib/format";
import type { Currency, SalesReport } from "@/lib/types";

const config = {
  previous: { label: "Previous period", color: "#8a92a8" },
  current: { label: "This period", color: "#2f49b8" },
};

/** Revenue on each day, over the same day of the period before. */
export function RevenueChart({ daily, currency }: { daily: SalesReport["daily"]; currency: Currency }) {
  if (daily.every((d) => !d.current && !d.previous)) {
    return <p className="py-20 text-center text-muted-foreground">No sales in this period or the one before.</p>;
  }
  const rows = daily.map((d) => ({ ...d, day: dayLabel(d.date) }));
  const last = rows.length - 1;
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-72 w-full text-[13px]">
        <AreaChart data={rows} margin={{ top: 28, right: 14, left: 0 }} accessibilityLayer>
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-current)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--color-current)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} />
          <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={(cents) => compact(cents / 100)} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                className="text-sm"
                formatter={(value, name) => (
                  <span className="flex w-full items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: `var(--color-${name})` }} />
                    {config[name as keyof typeof config].label}
                    <strong className="ml-auto pl-3 tabular-nums">{money(Number(value), currency)}</strong>
                  </span>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Area
            dataKey="previous"
            type="monotone"
            isAnimationActive={false}
            stroke="var(--color-previous)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="none"
          />
          <Area
            dataKey="current"
            type="monotone"
            isAnimationActive={false}
            stroke="var(--color-current)"
            strokeWidth={2}
            fill="url(#revenue-fill)"
            dot={false}
            activeDot={{ r: 5 }}
          >
            <LabelList
              dataKey="current"
              content={({ index, x, y, value }) =>
                index === last ? (
                  <text
                    x={Number(x) + 8}
                    y={Number(y) - 12}
                    textAnchor="end"
                    className="fill-foreground text-sm font-semibold"
                  >
                    {money(Number(value), currency, true)}
                  </text>
                ) : null
              }
            />
          </Area>
        </AreaChart>
      </ChartContainer>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer font-medium text-link">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">{daily.length} days earlier</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.toReversed().map((d) => (
                <TableRow key={d.date}>
                  <TableCell className="py-1.5">{d.day}</TableCell>
                  <TableCell className="py-1.5 text-right tabular-nums">{money(d.current, currency)}</TableCell>
                  <TableCell className="py-1.5 text-right tabular-nums">{money(d.previous, currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
