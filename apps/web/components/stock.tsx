import { Badge } from "@/components/ui/badge";
import { number, stockLevel, type StockLevel } from "@/lib/format";
import type { Variant } from "@/lib/types";
import { cn } from "@/lib/utils";

const levelStyle: Record<StockLevel, string> = {
  ok: "bg-ok-soft text-ok",
  low: "bg-low-soft text-low-text",
  out: "bg-out-soft text-destructive",
};
const levelText: Record<StockLevel, string> = { ok: "In stock", low: "Low stock", out: "Out of stock" };

/** The level in words. */
export function StockLevelTag({ level }: { level: StockLevel }) {
  return <Badge className={cn("h-6 px-2 text-[13px]", levelStyle[level])}>{levelText[level]}</Badge>;
}

/** The units in stock, colored by level. The level is also in the tooltip and read out by screen readers. */
export function StockCount({ variant }: { variant: Variant }) {
  const level = stockLevel(variant);
  return (
    <span
      title={levelText[level]}
      className={cn(
        "inline-flex min-w-18 items-center justify-center rounded-md px-2 py-1 text-sm font-semibold whitespace-nowrap tabular-nums",
        levelStyle[level],
      )}
    >
      {number(variant.stock)}
      <span className="sr-only">, {levelText[level]}</span>
    </span>
  );
}

const statusText = { draft: "Draft", active: "Active", archived: "Archived" };
export function StatusTag({ status }: { status: keyof typeof statusText }) {
  return (
    <Badge
      variant="outline"
      className={
        status === "active" ? "border-primary/40 bg-accent" : "border-dashed border-foreground/30 text-muted-foreground"
      }
    >
      {statusText[status]}
    </Badge>
  );
}
