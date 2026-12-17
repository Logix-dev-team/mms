"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { compact, money, monthLabel, number } from "@/lib/format";
import type { Currency, GrowthReport } from "@/lib/types";
import { Percent } from "./stat-card";

const config = { revenue: { label: "Revenue", color: "#3f5fd6" } };

/** Revenue in each month. The last one is paler, as it isn't over yet. */
export function MonthsChart({ months, currency }: { months: GrowthReport["months"]; currency: Currency }) {
  if (months.every((m) => !m.revenue)) {
    return <p className="py-20 text-center text-muted-foreground">No sales in the last twelve months.</p>;
  }
  const last = months.length - 1;
  const rows = months.map((m, i) => ({
    ...m,
    label: monthLabel(m.month),
    full: monthLabel(m.month, true) + (i === last ? ", so far" : ""),
  }));
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-72 w-full text-[13px]">
        <BarChart data={rows} margin={{ top: 20, right: 4, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={(cents) => compact(cents / 100)} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                className="text-sm"
                labelFormatter={(_, items) => items[0]?.payload.full}
                formatter={(value) => <strong className="tabular-nums">{money(Number(value), currency)}</strong>}
              />
            }
          />
          <Bar dataKey="revenue" isAnimationActive={false} radius={[4, 4, 0, 0]} maxBarSize={44}>
            {rows.map((m, i) => (
              <Cell key={m.month} fill="var(--color-revenue)" fillOpacity={i === last ? 0.5 : 1} />
            ))}
            <LabelList
              dataKey="revenue"
              position="top"
              className="fill-foreground text-[12px] font-semibold max-sm:hidden"
              formatter={(cents) => (Number(cents) ? compact(Number(cents) / 100) : "")}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <p className="mt-2 text-[13px] text-muted-foreground">
        {monthLabel(months[last].month, true)} is paler because it isn&apos;t over yet.
      </p>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer font-medium text-link">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Units sold</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">vs. month before</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows
                .map((m, i) => (
                  <TableRow key={m.month}>
                    <TableCell className="py-1.5">{m.full}</TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">{number(m.units)}</TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">{money(m.revenue, currency)}</TableCell>
                    <TableCell className="py-1.5 text-right">
                      {/* A part of a month can't be compared with a whole one. */}
                      {i && i !== last && rows[i - 1].revenue ? (
                        <Percent now={m.revenue} before={rows[i - 1].revenue} />
                      ) : (
                        "–"
                      )}
                    </TableCell>
                  </TableRow>
                ))
                .toReversed()}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
