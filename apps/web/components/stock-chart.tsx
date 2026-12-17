"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { compact, number } from "@/lib/format";
import type { DailyStock } from "@/lib/types";

function dayLabel(date: string) {
  // The date is a calendar day, so it is read and shown in one fixed zone.
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

// The chart sets --color-added and --color-removed from these, so they can't refer to the theme's own.
const config = {
  added: { label: "Added", color: "#348ff8" },
  removed: { label: "Removed", color: "#d9622b" },
};

/** Units added rise above the line, units removed hang below it, on one scale. */
export function StockChart({ daily }: { daily: DailyStock[] }) {
  if (daily.every((d) => !d.added && !d.removed)) {
    return <p className="py-16 text-center text-muted-foreground">No stock changes in this period.</p>;
  }
  const rows = daily.map((d) => ({ day: dayLabel(d.date), added: d.added, removed: -d.removed }));
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-72 w-full text-[13px]">
        <BarChart data={rows} stackOffset="sign" margin={{ top: 8, right: 4, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} />
          <YAxis width={40} tickLine={false} axisLine={false} tickFormatter={(n) => compact(Math.abs(n))} />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" />
          <ChartTooltip
            content={
              <ChartTooltipContent
                className="text-sm"
                formatter={(value, name) => (
                  <span className="flex w-full items-center gap-2">
                    <span className="size-2.5 rounded-[2px]" style={{ background: `var(--color-${name})` }} />
                    {config[name as keyof typeof config].label}
                    <strong className="ml-auto tabular-nums">{number(Math.abs(Number(value)))}</strong>
                  </span>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar
            dataKey="added"
            isAnimationActive={false}
            stackId="units"
            fill="var(--color-added)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            dataKey="removed"
            isAnimationActive={false}
            stackId="units"
            fill="var(--color-removed)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ChartContainer>

      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer font-medium text-link">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead className="text-right">Added</TableHead>
                <TableHead className="text-right">Removed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {daily.toReversed().map((d) => (
                <TableRow key={d.date}>
                  <TableCell className="py-1.5">{dayLabel(d.date)}</TableCell>
                  <TableCell className="py-1.5 text-right tabular-nums">{number(d.added)}</TableCell>
                  <TableCell className="py-1.5 text-right tabular-nums">{number(d.removed)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
