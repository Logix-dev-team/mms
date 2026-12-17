import { eq, sql } from "drizzle-orm";
import type { Tx } from "./db/index.ts";
import { marketplaces, orderItems, orders, products, variants, workspaces } from "./db/schema.ts";
import { HttpError } from "./errors.ts";
import { changeStock } from "./stock.ts";

type Order = typeof orders.$inferSelect;
type Line = {
  variant: typeof variants.$inferSelect;
  product: typeof products.$inferSelect;
  quantity: number;
  priceCents: number;
};
type Fields = Omit<typeof orders.$inferInsert, "id" | "number" | "marketplaceId" | "currency">;

/** Always the same order, so that two orders for the same variants can't wait on each other forever. */
const byVariant = <T extends { variantId: string }>(items: T[]) =>
  items.toSorted((a, b) => (a.variantId < b.variantId ? -1 : 1));

/** Saves an order and takes its items out of stock. Throws when any item is short, so call it in a transaction. */
export async function placeOrder(
  tx: Tx,
  marketplace: Pick<typeof marketplaces.$inferSelect, "id" | "workspaceId">,
  fields: Fields,
  lines: Line[],
) {
  const currency = lines[0]!.variant.currency;
  if (lines.some((l) => l.variant.currency !== currency)) {
    throw new HttpError(400, "Every item in an order must be priced in the same currency.");
  }
  // Also makes orders placed at once take turns, so that none share a number.
  const [counter] = await tx
    .update(workspaces)
    .set({ nextOrderNumber: sql`${workspaces.nextOrderNumber} + 1` })
    .where(eq(workspaces.id, marketplace.workspaceId))
    .returning({ next: workspaces.nextOrderNumber });
  const [order] = await tx
    .insert(orders)
    .values({ ...fields, number: counter!.next - 1, marketplaceId: marketplace.id, currency })
    .returning();
  const items = await tx
    .insert(orderItems)
    .values(
      lines.map(({ product, variant, quantity, priceCents }) => ({
        orderId: order!.id,
        variantId: variant.id,
        productName: product.name,
        sku: variant.sku,
        variantName: product.optionNames.map((name) => variant.options[name]).join(" / "),
        quantity,
        priceCents,
      })),
    )
    .returning();
  for (const { variantId, quantity, priceCents } of byVariant(lines.map((l) => ({ ...l, variantId: l.variant.id })))) {
    await changeStock(tx, variantId, {
      delta: -quantity,
      reason: "sold",
      note: `Order #${order!.number}`,
      orderId: order!.id,
      priceCents,
    });
  }
  return { ...order!, items };
}

/** Puts the items of a cancelled or returned order back into stock. */
export async function putBack(tx: Tx, order: Order, reason: "cancelled" | "returned") {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  // A deleted variant has no stock to go back to.
  const kept = items.flatMap(({ variantId, quantity }) => (variantId ? [{ variantId, quantity }] : []));
  for (const { variantId, quantity } of byVariant(kept)) {
    await changeStock(tx, variantId, { delta: quantity, reason, note: `Order #${order.number}`, orderId: order.id });
  }
}
