import { and, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import type { Db, Tx } from "./db/index.ts";
import { marketplaces, products, stockMovements, variants, workspaces } from "./db/schema.ts";
import { conflict, HttpError, notFound } from "./errors.ts";
import type { stockAdjustment, VariantCreate } from "./schemas.ts";

type Product = Pick<typeof products.$inferSelect, "id" | "marketplaceId" | "optionNames">;

/** Adds variants to a product and records their opening stock. */
export async function insertVariants(tx: Tx, product: Product, input: VariantCreate[]) {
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
  const [marketplace] = await tx
    .select({ currency: marketplaces.currency, lowStockAt: workspaces.lowStockAt })
    .from(marketplaces)
    .innerJoin(workspaces, eq(workspaces.id, marketplaces.workspaceId))
    .where(eq(marketplaces.id, product.marketplaceId));
  if (!marketplace) throw notFound("Marketplace");
  const rows = await tx
    .insert(variants)
    .values(
      input.map((v) => ({
        ...v,
        lowStockAt: v.lowStockAt ?? marketplace.lowStockAt,
        currency: v.currency ?? marketplace.currency,
        productId: product.id,
        marketplaceId: product.marketplaceId,
      })),
    )
    .returning();
  const opening = rows.filter((v) => v.stock > 0);
  if (opening.length) {
    await tx
      .insert(stockMovements)
      .values(
        opening.map((v) => ({ variantId: v.id, delta: v.stock, stockAfter: v.stock, reason: "initial" as const })),
      );
  }
  return rows;
}

type StockChange = Pick<typeof stockMovements.$inferInsert, "delta" | "reason" | "note" | "orderId"> & {
  /** What one unit sold for, when that isn't the variant's current price. */
  priceCents?: number;
};

/** Changes a variant's stock and records why, as part of a larger step. */
export async function changeStock(tx: Tx, variantId: string, { priceCents, ...change }: StockChange) {
  const { delta, reason } = change;
  // The check is part of the UPDATE so that simultaneous sales can't take stock below zero.
  const [variant] = await tx
    .update(variants)
    .set({ stock: sql`${variants.stock} + ${delta}` })
    .where(and(eq(variants.id, variantId), sql`${variants.stock} + ${delta} >= 0`))
    .returning();
  if (!variant) {
    const [current] = await tx
      .select({ stock: variants.stock, sku: variants.sku })
      .from(variants)
      .where(eq(variants.id, variantId));
    if (!current) throw notFound("Variant");
    throw conflict(`Only ${current.stock} of ${current.sku} in stock, so ${-delta} can't be removed.`);
  }
  const [movement] = await tx
    .insert(stockMovements)
    .values({
      ...change,
      variantId,
      stockAfter: variant.stock,
      ...(reason === "sold" && { 
        priceCents: priceCents ?? variant.priceCents,
        costCents: variant.costCents,
        currency: variant.currency,
      }),
    })
    .returning();
  return { variant, movement: movement! };
}

/** Changes a variant's stock and records why, as one step. */
export function adjustStock(db: Db, variantId: string, change: z.infer<typeof stockAdjustment>) {
  return db.transaction((tx) => changeStock(tx, variantId, change));
}
