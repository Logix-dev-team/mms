"use client";

import { ChannelLogo } from "@/components/channel";
import { useSeen } from "@/lib/use-seen";
import { cn } from "@/lib/utils";

const places = [
  { key: "amazon", name: "Amazon" },
  { key: "noon", name: "Noon" },
  { key: "website", name: "Website" },
  { key: "warehouse", name: "Warehouse" },
] as const;
const LOW = 15;

/** From the same sample business as the screenshots. */
const rows = [
  { name: "Insulated Bottle 750 ml", sku: "BTL-750-CHA", stock: [46, 46, 0, 463] },
  { name: "Chef Knife 20 cm", sku: "KNF-20", stock: [60, 12, 12, 554] },
  { name: "Ceramic Mug, Set of 4", sku: "MUG-CR4-WHI", stock: [33, 33, 120, 469] },
  { name: "LED Desk Lamp", sku: "LMP-DSK-WHI", stock: [38, 9, 9, 201] },
  { name: "Cast Iron Skillet 26 cm", sku: "SKL-26", stock: [77, 55, 55, 353] },
];

/** The stock of a few SKUs in each place, the way the portal shows it. */
export function StockTable() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.3);
  return (
  <div
    ref={ref}
    className="relative overflow-x-auto rounded-2xl border border-night/12 bg-white"
    tabIndex={0}
    role="region"
    aria-label="Stock of five sample products in each place"
  >
    <table className="w-full text-[13px] tabular-nums sm:min-w-2xl sm:text-[15px]">
      <thead>
        <tr className="border-b border-night/12 text-night/70">
          <th scope="col" className="py-3.5 pr-1 pl-3.5 text-left font-medium sm:px-5">
            Product
          </th>
          {places.map(({ key, name }) => (
            <th key={key} scope="col" className="px-1.5 py-3.5 font-medium sm:px-3">
              <span className="flex items-center justify-end gap-2">
                <ChannelLogo channel={key} /> <span className="max-sm:sr-only">{name}</span>
              </span>
            </th>
          ))}
          <th scope="col" className="py-3.5 pr-3.5 pl-1.5 text-right font-medium sm:pr-5 sm:pl-3">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, sku, stock }, row) => (
          <tr
            key={sku}
            style={{ transitionDelay: `${row * 80}ms` }}
            className={cn(
              "border-b border-night/8 transition-[opacity,translate] duration-500 ease-out last:border-0 motion-reduce:transition-none",
              seen ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
            )}
          >
            <th scope="row" className="py-3 pr-1 pl-3.5 text-left font-medium sm:px-5">
              {name}
              <span className="block text-[13px] font-normal max-sm:hidden text-night/60">{sku}</span>
            </th>
            {stock.map((units, i) => (
              <td key={places[i].key} className="px-1.5 py-3 text-right sm:px-3">
                <span
                  className={cn(
                    units <= LOW && "rounded-md px-1.5 py-1 font-semibold sm:px-2",
                    units <= LOW && (units ? "bg-low-soft text-low-text" : "bg-out-soft text-destructive"),
                    // Once the rows are in, what needs attention gives one small beat.
                    units <= LOW && seen && "inline-block motion-safe:animate-[beat_0.6s_ease-out_both]",
                  )}
                  style={units <= LOW ? { animationDelay: `${600 + row * 80}ms` } : undefined}
                >
                  {units}
                </span>
              </td>
            ))}
            <td className="py-3 pr-3.5 pl-1.5 text-right font-semibold sm:pr-5 sm:pl-3">{stock.reduce((n, units) => n + units, 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
  );
}
