import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money } from "@/lib/format";
import { itemName, orderName, orderTotal } from "@/lib/orders";
import { flag, regionName } from "@/lib/regions";
import type { Order } from "@/lib/types";
import { ChannelLogo } from "./channel";
import { OrderMenu } from "./order-actions";
import { OrderStatusTag } from "./order-status";
import { Day } from "./shared";

export function OrdersTable({ orders }: { orders: Order[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Order ID</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Marketplace</TableHead>
          <TableHead>Customer region</TableHead>
          <TableHead>Items</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="pl-6">Status</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => {
          const [first, ...rest] = order.items;
          return (
            <TableRow key={order.id}>
              <TableCell className="whitespace-nowrap">
                <Link href={`/portal/orders/${order.id}`} className="font-medium hover:underline">
                  {orderName(order)}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                <Day iso={order.createdAt} />
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <ChannelLogo channel={order.marketplace.channel} className="size-6" /> {order.marketplace.name}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {order.country && (
                  <span aria-hidden className="mr-2 text-lg leading-none">
                    {flag(order.country)}
                  </span>
                )}
                {regionName(order) || <span className="text-muted-foreground">Not set</span>}
              </TableCell>
              <TableCell className="min-w-44 whitespace-normal">
                {itemName(first)} × {first.quantity}
                {rest.length > 0 && <span className="text-muted-foreground"> and {rest.length} more</span>}
              </TableCell>
              <TableCell className="text-right whitespace-nowrap tabular-nums">
                {money(orderTotal(order.items), order.currency)}
              </TableCell>
              <TableCell className="pl-6">
                <OrderStatusTag status={order.status} />
              </TableCell>
              <TableCell className="text-right">
                <OrderMenu order={order} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
