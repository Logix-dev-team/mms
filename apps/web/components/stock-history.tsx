"use client";

import { History } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { number } from "@/lib/format";
import type { Movement, Reason } from "@/lib/types";
import { cn } from "@/lib/utils";
import { reasonText, signed } from "./activity";
import { When } from "./shared";

const FIRST = 5;

const tone: Record<Reason, string> = {
  initial: "bg-secondary text-foreground",
  received: "bg-ok-soft text-ok",
  returned: "bg-ok-soft text-ok",
  sold: "bg-accent text-link",
  damaged: "bg-out-soft text-destructive",
  correction: "bg-low-soft text-low-text",
};

/** A product's latest stock changes. `limit` is how many were asked for, so a full list may not be everything. */
export function StockHistory({ movements, limit }: { movements: Movement[]; limit: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? movements : movements.slice(0, FIRST);
  return (
    <Card className="gap-3 pb-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History aria-hidden className="size-5 text-link" /> Stock history
        </CardTitle>
      </CardHeader>
      {movements.length === 0 ? (
        <CardContent className="pb-3 text-muted-foreground">Stock changes will be listed here.</CardContent>
      ) : (
        <div className={cn("px-2", all && "max-h-128 overflow-y-auto")}>
          <Table>
            <TableHeader className="bg-secondary">
              <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-foreground">
                <TableHead>SKU</TableHead>
                <TableHead>What happened</TableHead>
                <TableHead className="text-right">Change</TableHead>
                <TableHead className="text-right">Stock after</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="whitespace-nowrap">
                    <span className="font-medium">{m.sku}</span>
                    <span className="block text-[13px] text-muted-foreground tabular-nums">
                      <When iso={m.createdAt} />
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge className={tone[m.reason]}>{reasonText[m.reason]}</Badge>
                    {m.note && <span className="mt-1 block text-[13px] text-muted-foreground">{m.note}</span>}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{signed(m.delta)}</TableCell>
                  <TableCell className="text-right tabular-nums">{number(m.stockAfter)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {(movements.length > FIRST || all) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pb-2">
          <Button variant="link" size="sm" className="text-link" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show ${movements.length - FIRST} more`}
          </Button>
          {all && movements.length === limit && (
            <span className="text-sm text-muted-foreground">These are the latest {limit} changes.</span>
          )}
        </div>
      )}
    </Card>
  );
}
