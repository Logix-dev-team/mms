"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Product, Variant } from "@/lib/types";
import { StockDialog, VariantDialog } from "./variants-table";

/** What can be done with one SKU from a product list. */
export function VariantMenu({ product, variant }: { product: Product; variant: Variant }) {
  const [dialog, setDialog] = useState<"stock" | "edit">();
  const close = () => setDialog(undefined);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${variant.sku}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onSelect={() => setDialog("stock")}>Update stock</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("edit")}>Edit SKU</DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/products/${product.id}`}>Open product</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "stock" && <StockDialog product={product} variant={variant} onClose={close} />}
      {dialog === "edit" && (
        <VariantDialog product={product} variant={variant} usualCurrency={variant.currency} onClose={close} />
      )}
    </>
  );
}
