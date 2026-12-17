import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BackLinks } from "@/components/back-links";
import { ChannelLogo } from "@/components/channel";
import { OrderButtons } from "@/components/order-actions";
import { OrderStatusTag } from "@/components/order-status";
import { Thumb, When } from "@/components/shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { variantImage } from "@/lib/colors";
import { money, number } from "@/lib/format";
import { orderName, orderTotal } from "@/lib/orders";
import { flag, regionName } from "@/lib/regions";
import { get } from "@/lib/server-api";
import type { OrderDetails } from "@/lib/types";

type Props = PageProps<"/portal/orders/[id]">;

const load = (id: string) => get<OrderDetails>(`/orders/${encodeURIComponent(id)}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Order ${orderName(await load((await params).id))}` };
}

export default async function OrderPage({ params }: Props) {
  const { items, ...order } = await load((await params).id);
  const { marketplace } = order;
  return (
    <>
      <BackLinks
        above={[
          { href: "/portal/orders", label: "Orders" },
          { href: "/portal/orders/all", label: "All orders" },
        ]}
        page={orderName(order)}
      />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold wrap-break-word sm:text-[1.75rem]">Order {orderName(order)}</h1>
            <OrderStatusTag status={order.status} />
          </div>
          <p className="mt-1 text-muted-foreground">
            Added <When iso={order.createdAt} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderButtons order={order} />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <Card className="gap-3 pb-2">
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <div className="px-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Product</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Thumb
                          src={item.product && item.variant && variantImage(item.product, item.variant)}
                          name={item.productName}
                          className="size-10"
                        />
                        <div>
                          {item.product ? (
                            <Link href={`/portal/products/${item.product.id}`} className="font-medium hover:underline">
                              {item.productName}
                            </Link>
                          ) : (
                            <span className="font-medium">{item.productName}</span>
                          )}
                          {item.variantName && <p className="text-sm text-muted-foreground">{item.variantName}</p>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{item.sku}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(item.priceCents, order.currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{number(item.quantity)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {money(item.quantity * item.priceCents, order.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter className="bg-transparent">
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="text-right">
                    Order total
                  </TableCell>
                  <TableCell className="text-right text-lg font-bold whitespace-nowrap tabular-nums">
                    {money(orderTotal(items), order.currency)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y border-y">
              <Detail label="Marketplace">
                <Link href={`/portal/marketplaces/${marketplace.id}`} className="flex items-center gap-2 hover:underline">
                  <ChannelLogo channel={marketplace.channel} /> {marketplace.name}
                </Link>
              </Detail>
              {order.reference && <Detail label="Our number">#{order.number}</Detail>}
              <Detail label="Customer">{order.customerName}</Detail>
              <Detail label="Phone">{order.customerPhone}</Detail>
              <Detail label="Region">
                {order.country && <span aria-hidden>{flag(order.country)} </span>}
                {regionName(order)}
              </Detail>
              <Detail label="Address">{order.address}</Detail>
              <Detail label="Tracking">{order.trackingNumber}</Detail>
              <Detail label="Note">{order.note}</Detail>
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  const empty = !(Array.isArray(children) ? children.some(Boolean) : children);
  return (
    <div className="flex items-baseline gap-4 py-2.5">
      <dt className="w-24 shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium wrap-break-word whitespace-pre-line">
        {empty ? <span className="font-normal text-muted-foreground">Not set</span> : children}
      </dd>
    </div>
  );
}
