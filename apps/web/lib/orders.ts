import type { Order, OrderItem } from "./types";

/** What people call an order: the marketplace's number for it, or ours when it has none. */
export const orderName = (order: Pick<Order, "reference" | "number">) => order.reference || `#${order.number}`;

export const orderTotal = (items: Pick<OrderItem, "quantity" | "priceCents">[]) =>
  items.reduce((n, i) => n + i.quantity * i.priceCents, 0);

/** "Scrub set (Navy / M)" */
export const itemName = (item: OrderItem) =>
  item.variantName ? `${item.productName} (${item.variantName})` : item.productName;
