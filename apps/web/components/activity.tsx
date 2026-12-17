import Link from "next/link";
import { variantColor, variantImage } from "@/lib/colors";
import { number, variantName } from "@/lib/format";
import type { ActivityItem, Reason, RestockItem } from "@/lib/types";
import { Swatch } from "./swatch";
import { Thumb } from "./shared";

export const reasonText: Record<Reason, string> = {
  initial: "Opening stock",
  received: "Received",
  sold: "Sold",
  returned: "Returned",
  damaged: "Damaged or lost",
  correction: "Counted",
  cancelled: "Order cancelled",
  transferred: "Moved",
};

export const signed = (delta: number) => `${delta > 0 ? "+" : "−"}${number(Math.abs(delta))}`;

/** Picture, product name and which variant of it. */
export function VariantLabel({
  product,
  variant,
  detail,
}: Pick<RestockItem, "product" | "variant"> & { detail?: string }) {
  const color = variantColor(product, variant);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Thumb src={variantImage(product, variant)} name={product.name} className="size-10" />
      <div className="min-w-0">
        <Link href={`/portal/products/${product.id}`} className="block truncate font-medium hover:underline">
          {product.name}
        </Link>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {color && <Swatch hex={color.hex} className="size-3" />}
          <span className="truncate">
            {[variantName(product, variant) || variant.sku, detail].filter(Boolean).join(", ")}
          </span>
        </p>
      </div>
    </div>
  );
}

export function ActivityRow({ item }: { item: ActivityItem }) {
  return (
    <li className="flex items-center justify-between gap-4 py-2.5">
      <VariantLabel product={item.product} variant={item.variant} />
      <div className="shrink-0 text-right">
        <p className="font-semibold tabular-nums">{signed(item.delta)}</p>
        <p className="text-sm text-muted-foreground">{reasonText[item.reason]}</p>
      </div>
    </li>
  );
}
