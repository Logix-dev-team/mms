import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { reasonText, signed, VariantLabel } from "@/components/activity";
import { BackLinks } from "@/components/back-links";
import { Pagination } from "@/components/pagination";
import { When } from "@/components/shared";
import { number } from "@/lib/format";
import { get } from "@/lib/server-api";
import type { ActivityItem, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Stock history" };

export default async function StockHistoryPage({ searchParams }: PageProps<"/portal/activity/history">) {
  const given = Number((await searchParams).page);
  const wanted = Number.isInteger(given) && given > 0 && given <= 100_000 ? given : 1;
  const { items, ...paging } = await get<Page<ActivityItem>>(`/movements?page=${wanted}`);
  return (
    <>
      <BackLinks above={[{ href: "/portal/activity", label: "Inventory & Stock" }]} page="Stock history" />
      <PageHeader title="Stock history" description="Every stock change, newest first." />
      {items.length === 0 ? (
        <Card className="p-8 text-muted-foreground">
          Every stock change is listed here, starting with a product&apos;s opening stock.
        </Card>
      ) : (
        <Card className="px-2 py-1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="max-md:hidden">Marketplace</TableHead>
                <TableHead>What happened</TableHead>
                <TableHead>When</TableHead>
                <TableHead className="text-right">Change</TableHead>
                <TableHead className="text-right">Stock after</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <VariantLabel product={item.product} variant={item.variant} />
                  </TableCell>
                  <TableCell className="max-md:hidden">{item.marketplace.name}</TableCell>
                  <TableCell>
                    {reasonText[item.reason]}
                    {item.note && <span className="block text-sm text-muted-foreground">{item.note}</span>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                    <When iso={item.createdAt} />
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{signed(item.delta)}</TableCell>
                  <TableCell className="text-right tabular-nums">{number(item.stockAfter)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <Pagination {...paging} href={(page) => `/portal/activity/history?page=${page}`} />
    </>
  );
}
