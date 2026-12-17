"use client";

import { Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { number, share } from "@/lib/format";

type Slice = { name: string; units: number; color: string };

/** How all units split over the places they are in. The list beside the ring doubles as its legend and table. */
export function InventoryDistribution({ slices }: { slices: Slice[] }) {
  const total = slices.reduce((n, s) => n + s.units, 0);
  if (!total) return <p className="py-12 text-center text-muted-foreground">Nothing is in stock yet.</p>;
  // The chart writes these keys into CSS, so they can't be names people typed.
  const rows = slices.map((s, i) => ({ key: `slice${i}`, units: s.units, fill: s.color }));
  const config = Object.fromEntries(slices.map((s, i) => [`slice${i}`, { label: s.name }]));
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-4">
      <div className="relative size-40 shrink-0">
        <ChartContainer config={config} className="aspect-square size-full">
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="key" className="text-sm" />} />
            <Pie
              data={rows.filter((r) => r.units)}
              dataKey="units"
              nameKey="key"
              innerRadius="78%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </PieChart>
        </ChartContainer>
        <p className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <strong className="text-xl leading-tight tabular-nums">{number(total)}</strong>
          <span className="text-[13px] text-muted-foreground">total units</span>
        </p>
      </div>
      <dl className="min-w-48 flex-1 divide-y">
        {slices.map((s, i) => (
          <div key={i} className="flex items-center gap-2 py-2">
            <span aria-hidden className="size-3 shrink-0 rounded-[3px]" style={{ background: s.color }} />
            <dt className="mr-auto min-w-0 truncate">{s.name}</dt>
            <dd className="whitespace-nowrap tabular-nums">
              <strong>{number(s.units)}</strong>
              <span className="inline-block w-14 text-right text-muted-foreground">{share(s.units, total)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
