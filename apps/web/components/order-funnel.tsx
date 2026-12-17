import { number, share } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

/** How far the period's orders have got: each bar is the share of all orders that reached that step. */
export function OrderFunnel({ counts }: { counts: Record<OrderStatus, number> }) {
  const total = Object.values(counts).reduce((n, c) => n + c, 0);
  const steps = [
    { label: "Placed", value: total },
    { label: "Not cancelled", value: total - counts.cancelled },
    // A returned order was shipped first.
    { label: "Shipped", value: counts.shipped + counts.delivered + counts.returned },
    { label: "Delivered", value: counts.delivered },
  ];
  return (
    <dl className="space-y-6 py-1">
      {steps.map(({ label, value }) => (
        <div key={label}>
          <div className="mb-2.5 flex justify-between gap-4">
            <dt>{label}</dt>
            <dd className="whitespace-nowrap tabular-nums">
              <strong className="font-semibold">{number(value)}</strong>
              <span className="inline-block w-16 text-right text-muted-foreground">{share(value, total)}</span>
            </dd>
          </div>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-[#3f5fd6]" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </dl>
  );
}
