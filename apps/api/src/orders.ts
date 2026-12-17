import { optionsOf, type Tx } from "./db/index.ts";
import { HttpError } from "./errors.ts";
import type { Marketplace, Order, Prisma, Product, Variant } from "./generated/prisma/client.ts";
import { changeStock } from "./stock.ts";

type Line = {
  variant: Variant;
  product: Product;
  quantity: number;
  priceCents: number;
};
type Fields = Omit<Prisma.OrderUncheckedCreateInput, "id" | "number" | "marketplaceId" | "currency" | "items" | "movements">;

/** Always the same order, so that two orders for the same variants can't wait on each other forever. */
const byVariant = <T extends { variantId: string }>(items: T[]) =>
  items.toSorted((a, b) => (a.variantId < b.variantId ? -1 : 1));

/** Saves an order and takes its items out of stock. Throws when any item is short, so call it in a transaction. */
export async function placeOrder(
  tx: Tx,
  marketplace: Pick<Marketplace, "id" | "workspaceId">,
  fields: Fields,
  lines: Line[],
) {
  const currency = lines[0]!.variant.currency;
  if (lines.some((l) => l.variant.currency !== currency)) {
    throw new HttpError(400, "Every item in an order must be priced in the same currency.");
  }
  // Also makes orders placed at once take turns, so that none share a number.
  const { nextOrderNumber } = await tx.workspace.update({
    where: { id: marketplace.workspaceId },
    data: { nextOrderNumber: { increment: 1 } },
    select: { nextOrderNumber: true },
  });
  const order = await tx.order.create({
    data: { ...fields, number: nextOrderNumber - 1, marketplaceId: marketplace.id, currency },
  });
  const items = await tx.orderItem.createManyAndReturn({
    data: lines.map(({ product, variant, quantity, priceCents }) => ({
      orderId: order.id,
      variantId: variant.id,
      productName: product.name,
      sku: variant.sku,
      variantName: product.optionNames.map((name) => optionsOf(variant)[name]).join(" / "),
      quantity,
      priceCents,
    })),
  });
  const createdAt = new Date();
  for (const { variantId, quantity, priceCents } of byVariant(lines.map((l) => ({ ...l, variantId: l.variant.id })))) {
    await changeStock(tx, variantId, {
      delta: -quantity,
      reason: "sold",
      note: `Order #${order.number}`,
      orderId: order.id,
      priceCents,
      createdAt,
    });
  }
  return { ...order, items };
}

/** Puts the items of a cancelled or returned order back into stock. */
export async function putBack(tx: Tx, order: Order, reason: "cancelled" | "returned") {
  const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
  // A deleted variant has no stock to go back to.
  const kept = items.flatMap(({ variantId, quantity }) => (variantId ? [{ variantId, quantity }] : []));
  const change = { reason, note: `Order #${order.number}`, orderId: order.id, createdAt: new Date() };
  for (const { variantId, quantity } of byVariant(kept)) {
    await changeStock(tx, variantId, { ...change, delta: quantity });
  }
}
