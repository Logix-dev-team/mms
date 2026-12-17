import { and, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import type { Db, Tx } from "./db/index.ts";
import { marketplaces, products, stockMovements, variants } from "./db/schema.ts";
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
    .select({ currency: marketplaces.currency })
    .from(marketplaces)
    .where(eq(marketplaces.id, product.marketplaceId));
  if (!marketplace) throw notFound("Marketplace");
  const rows = await tx
    .insert(variants)
    .values(
      input.map((v) => ({
        ...v,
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

/** Changes a variant's stock and records why, as one step. */
export function adjustStock(db: Db, variantId: string, { delta, reason, note }: z.infer<typeof stockAdjustment>) {
  return db.transaction(async (tx) => {
    // The check is part of the UPDATE so that simultaneous sales can't take stock below zero.
    const [variant] = await tx
      .update(variants)
      .set({ stock: sql`${variants.stock} + ${delta}` })
      .where(and(eq(variants.id, variantId), sql`${variants.stock} + ${delta} >= 0`))
      .returning();
    if (!variant) {
      const [current] = await tx.select({ stock: variants.stock }).from(variants).where(eq(variants.id, variantId));
      if (!current) throw notFound("Variant");
      throw conflict(`Only ${current.stock} in stock, so ${-delta} can't be removed.`);
    }
    const [movement] = await tx
      .insert(stockMovements)
      .values({
        variantId,
        delta,
        reason,
        note,
        stockAfter: variant.stock,
        ...(reason === "sold" && { priceCents: variant.priceCents, currency: variant.currency }),
      })
      .returning();
    return { variant, movement: movement! };
  });
}
