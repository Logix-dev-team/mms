import type { z } from "zod";
import type { Db, Tx } from "./db/index.ts";
import { conflict, HttpError, notFound } from "./errors.ts";
import type { Product, StockMovement } from "./generated/prisma/client.ts";
import type { stockAdjustment, VariantCreate } from "./schemas.ts";

/** Adds variants to a product and records their opening stock. */
export async function insertVariants(tx: Tx, product: Pick<Product, "id" | "marketplaceId" | "optionNames">, input: VariantCreate[]) {
  for (const { sku, options = {} } of input) {
    const matches =
      Object.keys(options).length === product.optionNames.length &&
      product.optionNames.every((n) => Object.hasOwn(options, n));
    if (!matches) {
      throw new HttpError(
        400,
        product.optionNames.length
          ? `Variant ${sku} needs a value for each of: ${product.optionNames.join(", ")}.`
          : `Variant ${sku} has options, but this product doesn't define any.`,
      );
    }
  }
  const marketplace = await tx.marketplace.findUnique({
    where: { id: product.marketplaceId },
    select: { currency: true, workspace: { select: { lowStockAt: true } } },
  });
  if (!marketplace) throw notFound("Marketplace");
  const rows = await tx.variant.createManyAndReturn({
    data: input.map((v) => ({
      ...v,
      lowStockAt: v.lowStockAt ?? marketplace.workspace.lowStockAt,
      currency: v.currency ?? marketplace.currency,
      productId: product.id,
      marketplaceId: product.marketplaceId,
    })),
  });
  const opening = rows.filter((v) => v.stock > 0);
  if (opening.length) {
    await tx.stockMovement.createMany({
      data: opening.map((v) => ({ variantId: v.id, delta: v.stock, stockAfter: v.stock, reason: "initial" })),
    });
  }
  return rows;
}

type StockChange = Pick<StockMovement, "delta" | "reason"> & {
  note?: string;
  orderId?: string;
  /** For several changes that count as one moment. */
  createdAt?: Date;
  /** What one unit sold for, when that isn't the variant's current price. */
  priceCents?: number;
};

/** Changes a variant's stock and records why, as part of a larger step. */
export async function changeStock(tx: Tx, variantId: string, { priceCents, ...change }: StockChange) {
  const { delta, reason } = change;
  // The check is part of the UPDATE so that simultaneous sales can't take stock below zero.
  const [variant] = await tx.variant.updateManyAndReturn({
    where: { id: variantId, stock: { gte: -delta } },
    data: { stock: { increment: delta } },
  });
  if (!variant) {
    const current = await tx.variant.findUnique({ where: { id: variantId }, select: { stock: true, sku: true } });
    if (!current) throw notFound("Variant");
    throw conflict(`Only ${current.stock} of ${current.sku} in stock, so ${-delta} can't be removed.`);
  }
  const movement = await tx.stockMovement.create({
    data: {
      ...change,
      variantId,
      stockAfter: variant.stock,
      ...(reason === "sold" && {
        priceCents: priceCents ?? variant.priceCents,
        costCents: variant.costCents,
        currency: variant.currency,
      }),
    },
  });
  return { variant, movement };
}

/** Changes a variant's stock and records why, as one step. */
export function adjustStock(db: Db, variantId: string, change: z.infer<typeof stockAdjustment>) {
  return db.$transaction((tx) => changeStock(tx, variantId, change));
}
