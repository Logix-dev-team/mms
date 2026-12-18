import type { ReactNode } from "react";
import { ChannelLogo } from "@/components/channel";
import { OrderFunnel } from "@/components/order-funnel";
import { OrderStatusTag } from "@/components/order-status";
import { CountTo } from "@/components/site/count-to";
import type { Channel, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

// One detail of the portal each, with the figures of the same sample business as the screenshots.

const orders: { id: string; channel: Channel; item: string; value: string; status: OrderStatus }[] = [
  { id: "NAE69019655", channel: "noon", item: "Glass Storage, Set of 5 × 2", value: "AED 435", status: "new" },
  { id: "406-8852070-1680232", channel: "amazon", item: "Bamboo Cutting Board × 1", value: "AED 188", status: "new" },
  { id: "#6498", channel: "website", item: "Chef Knife 20 cm × 1", value: "AED 195", status: "shipped" },
  { id: "NAE69018112", channel: "noon", item: "Cotton Bath Towel, Sand × 3", value: "AED 213", status: "delivered" },
];

export const OrdersCloseUp = () => (
  <ul className="divide-y divide-night/10 text-[15px]">
    {orders.map(({ id, channel, item, value, status }) => (
      <li key={id} className="flex items-center gap-3 py-3.5 sm:gap-3.5">
        <ChannelLogo channel={channel} className="size-7" />
        <div className="mr-auto min-w-0">
          <p className="truncate font-medium">{item}</p>
          <p className="truncate text-[13px] text-night/65">{id}</p>
        </div>
        <span className="tabular-nums max-sm:hidden">{value}</span>
        <span className="flex justify-end sm:w-26">
          <OrderStatusTag status={status} />
        </span>
      </li>
    ))}
  </ul>
);

export const ProgressCloseUp = () => (
  <div className="text-[15px]">
    <OrderFunnel counts={{ new: 34, shipped: 42, delivered: 665, cancelled: 24, returned: 23 }} />
  </div>
);

const channels: { name: string; channel: Channel; revenue: string; profit: string; margin: string }[] = [
  { name: "Amazon", channel: "amazon", revenue: "58,936", profit: "31,860", margin: "54.1%" },
  { name: "Noon", channel: "noon", revenue: "33,270", profit: "17,976", margin: "54.0%" },
  { name: "Website", channel: "website", revenue: "32,938", profit: "18,904", margin: "57.4%" },
];

export const ProfitCloseUp = () => (
  <Figures head={["Last 30 days, AED", "Revenue", "Profit", "Margin"]}>
    {channels.map(({ name, channel, revenue, profit, margin }) => (
      <Row key={name} name={name} channel={channel} cells={[revenue, profit]}>
        <span className="font-semibold">
          <CountTo value={margin} />
        </span>
      </Row>
    ))}
  </Figures>
);

const campaigns: { name: string; channel: Channel; spend: string; sales: string; roas: string; good: boolean }[] = [
  { name: "Brand searches", channel: "amazon", spend: "1,417", sales: "9,196", roas: "6.49x", good: true },
  { name: "Kitchen bestsellers", channel: "amazon", spend: "4,902", sales: "22,209", roas: "4.53x", good: true },
  { name: "Gift sets", channel: "website", spend: "2,088", sales: "7,451", roas: "3.57x", good: true },
  { name: "New arrivals", channel: "noon", spend: "2,459", sales: "5,969", roas: "2.43x", good: false },
];

/** Green from a target of 3x, as in the portal. */
export const AdsCloseUp = () => (
  <Figures head={["Campaign, AED", "Spend", "Sales", "ROAS"]}>
    {campaigns.map(({ name, channel, spend, sales, roas, good }) => (
      <Row key={name} name={name} channel={channel} cells={[spend, sales]}>
        <span
          className={cn("rounded-md px-1.5 py-1 font-semibold", good ? "bg-ok-soft text-ok" : "bg-low-soft text-low-text")}
        >
          {roas}
        </span>
      </Row>
    ))}
  </Figures>
);

const months = [
  ["Jan", 38.2],
  ["Feb", 39.9],
  ["Mar", 50.1],
  ["Apr", 51.7],
  ["May", 60.8],
  ["Jun", 69.8],
  ["Jul", 78.4],
  ["Aug", 82.4],
  ["Sep", 83.4],
  ["Oct", 105.9],
  ["Nov", 119.2],
] as const;

export const MonthsCloseUp = () => (
  <div role="img" aria-label="Revenue by month, rising from AED 38,200 in January to AED 119,200 in November">
    <div className="flex h-52 items-end gap-1.5 border-b border-night/15 sm:gap-2.5">
      {months.map(([month, revenue], i) => (
        <div key={month} className="flex h-full flex-1 flex-col justify-end">
          {(i === 0 || i === months.length - 1) && (
            <span className="mb-1.5 text-center text-[13px] font-semibold tabular-nums">{Math.round(revenue)}K</span>
          )}
          <div
            className={cn(
              "origin-bottom rounded-t-[4px] motion-safe:animate-[grow_0.7s_cubic-bezier(0.2,0.8,0.2,1)_both]",
              i === months.length - 1 ? "bg-leaf" : "bg-night/15",
            )}
            style={{ height: `${(revenue / 119.2) * 85}%`, animationDelay: `${i * 45}ms` }}
          />
        </div>
      ))}
    </div>
    <div className="mt-2 flex gap-1.5 text-center text-[12px] text-night/65 sm:gap-2.5 sm:text-[13px]">
      {months.map(([month]) => (
        <span key={month} className="flex-1">
          {month}
        </span>
      ))}
    </div>
  </div>
);

const Figures = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <table className="w-full text-sm tabular-nums sm:text-[15px]">
    <thead>
      <tr className="border-b border-night/15 text-[13px] text-night/65">
        {head.map((h, i) => (
          <th key={h} scope="col" className={cn("pb-2.5 font-medium", i ? "pl-2 text-right sm:pl-3" : "text-left")}>
            {h}
          </th>
        ))}
      </tr>
    </thead>
    <tbody className="divide-y divide-night/10">{children}</tbody>
  </table>
);

const Row = ({
  name,
  channel,
  cells,
  children,
}: {
  name: string;
  channel: Channel;
  cells: string[];
  children: ReactNode;
}) => (
  <tr>
    <th scope="row" className="py-3.5 text-left font-medium">
      <span className="flex items-center gap-2 sm:gap-2.5">
        <ChannelLogo channel={channel} className="size-5 sm:size-6" /> {name}
      </span>
    </th>
    {cells.map((cell, i) => (
      <td key={i} className="py-3.5 pl-2 text-right sm:pl-3">
        <CountTo value={cell} />
      </td>
    ))}
    <td className="py-3.5 pl-2 text-right sm:pl-3">{children}</td>
  </tr>
);
