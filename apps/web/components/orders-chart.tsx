"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { compact, dayLabel, number } from "@/lib/format";
import type { OrderSummary } from "@/lib/types";

const config = { orders: { label: "Orders", color: "#2f49b8" } };

/** Orders placed on each day. */
export function OrdersChart({ daily }: { daily: OrderSummary["daily"] }) {
  if (daily.every((d) => !d.orders)) {
    return <p className="py-16 text-center text-muted-foreground">No orders in this period.</p>;
  }
  const rows = daily.map((d) => ({ day: dayLabel(d.date), orders: d.orders }));
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-64 w-full text-[13px]">
        <AreaChart data={rows} margin={{ top: 8, right: 12, left: 0 }} accessibilityLayer>
          <defs>
            <linearGradient id="orders-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-orders)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--color-orders)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} />
          <YAxis width={40} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={compact} />
          <ChartTooltip content={<ChartTooltipContent className="text-sm" />} />
          <Area
            dataKey="orders"
            isAnimationActive={false}
            stroke="var(--color-orders)"
            strokeWidth={2}
            fill="url(#orders-fill)"
            dot={false}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ChartContainer>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer font-medium text-link">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead className="text-right">Orders</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {daily.toReversed().map((d) => (
                <TableRow key={d.date}>
                  <TableCell className="py-1.5">{dayLabel(d.date)}</TableCell>
                  <TableCell className="py-1.5 text-right tabular-nums">{number(d.orders)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
