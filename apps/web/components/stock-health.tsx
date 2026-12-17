import { ArrowRight, HeartPulse } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mainImage } from "@/lib/colors";
import { number } from "@/lib/format";
import type { Performance } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Thumb } from "./shared";

/** The share of each product's SKUs that are above their low stock level, worst first. */
export function StockHealth({ rows }: { rows: Performance["health"] }) {
  return (
    <Card className="gap-3 pb-2">
      <CardHeader className="flex items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <HeartPulse aria-hidden className="size-5 text-link" /> Stock health
        </CardTitle>
        <Link href="/products" className="flex items-center gap-1 text-sm font-medium text-link hover:underline">
          View all products <ArrowRight aria-hidden className="size-4" />
        </Link>
      </CardHeader>
      {rows.length === 0 ? (
        <CardContent className="pb-4 text-muted-foreground">Products appear here once you add them.</CardContent>
      ) : (
        <div className="px-2">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-center">SKUs</TableHead>
                <TableHead className="text-center">In stock</TableHead>
                <TableHead className="text-center">Low</TableHead>
                <TableHead className="text-center">Out</TableHead>
                <TableHead className="text-center">Health</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ product, marketplace, total, inStock, low, out }) => {
                const health = Math.round((inStock / total) * 100);
                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex min-w-36 items-center gap-3">
                        <Thumb src={mainImage(product)} name={product.name} className="size-11" />
                        <div>
                          <Link href={`/products/${product.id}`} className="font-semibold hover:underline">
                            {product.name}
                          </Link>
                          <p className="text-[13px] text-muted-foreground">{marketplace}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center tabular-nums">{number(total)}</TableCell>
                    <TableCell className="text-center font-semibold text-link tabular-nums">
                      {number(inStock)}
                    </TableCell>
                    <TableCell className={cn("text-center tabular-nums", low && "font-semibold text-low-text")}>
                      {number(low)}
                    </TableCell>
                    <TableCell className={cn("text-center tabular-nums", out && "font-semibold text-destructive")}>
                      {number(out)}
                    </TableCell>
                    <TableCell className="text-center">
                      <span
                        className={cn(
                          "inline-block min-w-14 rounded-md px-2 py-0.5 font-semibold tabular-nums",
                          health >= 90
                            ? "bg-accent text-link"
                            : health >= 50
                              ? "bg-low-soft text-low-text"
                              : "bg-out-soft text-destructive",
                        )}
                      >
                        {health}%
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
