import { and, asc, desc, eq, exists, getTableColumns, ilike, inArray, or, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf, workspaceOf } from "../access.ts";
import type { Db } from "../db/index.ts";
import { marketplaces, orderItems, orders, products, variants, workspaces } from "../db/schema.ts";
import { conflict, HttpError, notFound } from "../errors.ts";
import { orderSummary } from "../reports.ts";
import {
  idParams,
  orderCreate,
  orderQuery,
  orderStatusChange,
  orderUpdate,
  periodQuery,
  type OrderStatus,
} from "../schemas.ts";
import { changeStock } from "../stock.ts";

/** Where an order can go from each status. Cancelled and returned are final, since they can put units back into stock. */
const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  new: ["shipped", "delivered", "cancelled"],
  // Going back is for mistakes.
  shipped: ["new", "delivered", "returned"],
  delivered: ["shipped", "returned"],
  cancelled: [],
  returned: [],
};

/** Always the same order, so that two orders for the same variants can't wait on each other forever. */
const byVariant = <T extends { variantId: string }>(items: T[]) =>
  items.toSorted((a, b) => (a.variantId < b.variantId ? -1 : 1));

export const orderRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const withMarketplace = () =>
      db
        .select({
          ...getTableColumns(orders),
          marketplace: { id: marketplaces.id, name: marketplaces.name, channel: marketplaces.channel },
        })
        .from(orders)
        .innerJoin(marketplaces, eq(marketplaces.id, orders.marketplaceId));

    /** Orders from every marketplace, or from the one given, newest first. */
    app.get("/orders", { config: { access: "orders.view" }, schema: { querystring: orderQuery } }, async (req) => {
      const { marketplace, q, status, page, pageSize } = req.query;
      const pattern = q && `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      const where = and(
        inScope(orders.marketplaceId, scopeOf(req, marketplace ? [marketplace] : undefined)),
        status ? eq(orders.status, status) : undefined,
        pattern
          ? or(
              sql`${orders.number}::text = ${q.replace(/^#/, "")}`,
              ilike(orders.reference, pattern),
              ilike(orders.customerName, pattern),
              ilike(orders.customerPhone, pattern),
              ilike(orders.trackingNumber, pattern),
              ilike(orders.city, pattern),
              exists(
                db
                  .select({ one: sql`1` })
                  .from(orderItems)
                  .where(
                    and(
                      eq(orderItems.orderId, orders.id),
                      or(ilike(orderItems.sku, pattern), ilike(orderItems.productName, pattern)),
                    ),
                  ),
              ),
            )
          : undefined,
      );
      const [total, rows] = await Promise.all([
        db.$count(orders, where),
        withMarketplace()
          .where(where)
          .orderBy(desc(orders.createdAt), desc(orders.number))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);
      const itemRows = rows.length
        ? await db
            .select()
            .from(orderItems)
            .where(
              inArray(
                orderItems.orderId,
                rows.map((o) => o.id),
              ),
            )
            .orderBy(asc(orderItems.position))
        : [];
      const byOrder = Map.groupBy(itemRows, (i) => i.orderId);
      return { total, page, pageSize, items: rows.map((o) => ({ ...o, items: byOrder.get(o.id) ?? [] })) };
    });

    /** Order counts for the Orders page. */
    app.get("/orders/summary", { config: { access: "orders.view" }, schema: { querystring: periodQuery } }, (req) => orderSummary(db, scopeOf(req), req.query.days));

    /** Records an order and takes its items out of stock. Nothing is saved when any item is short. */
    app.post("/marketplaces/:id/orders", { config: { access: "orders.manage" }, schema: { params: idParams, body: orderCreate } }, async (req, reply) => {
      const { items, ...fields } = req.body;
      const created = await db.transaction(async (tx) => {
        const [marketplace] = await tx
          .select({ id: marketplaces.id })
          .from(marketplaces)
          .where(eq(marketplaces.id, req.params.id));
        if (!marketplace) throw notFound("Marketplace");

        const found = await tx
          .select({ variant: variants, product: products })
          .from(variants)
          .innerJoin(products, eq(products.id, variants.productId))
          .where(
            and(
              eq(variants.marketplaceId, marketplace.id),
              inArray(
                variants.id,
                items.map((i) => i.variantId),
              ),
            ),
          );
        const lines = items.map((item) => {
          const match = found.find((f) => f.variant.id === item.variantId);
          if (!match) throw new HttpError(400, "One of the items isn't sold in this marketplace.");
          return { ...match, ...item, priceCents: item.priceCents ?? match.variant.priceCents };
        });
        const currency = lines[0]!.variant.currency;
        if (lines.some((l) => l.variant.currency !== currency)) {
          throw new HttpError(400, "Every item in an order must be priced in the same currency.");
        }

        // Also makes orders placed at once take turns, so that none share a number.
        const [counter] = await tx
          .update(workspaces)
          .set({ nextOrderNumber: sql`${workspaces.nextOrderNumber} + 1` })
          .where(eq(workspaces.id, workspaceOf(req).id))
          .returning({ next: workspaces.nextOrderNumber });
        const [order] = await tx
          .insert(orders)
          .values({ ...fields, number: counter!.next - 1, marketplaceId: marketplace.id, currency })
          .returning();
        const saved = await tx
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
        for (const { variantId, quantity, priceCents } of byVariant(lines)) {
          await changeStock(tx, variantId, {
            delta: -quantity,
            reason: "sold",
            note: `Order #${order!.number}`,
            orderId: order!.id,
            priceCents,
          });
        }
        return { ...order!, items: saved };
      });
      return reply.code(201).send(created);
    });

    /** One order. Each item comes with its product and variant as they are now, or null once deleted. */
    app.get("/orders/:id", { config: { access: "orders.view" }, schema: { params: idParams } }, async (req) => {
      const [order] = await withMarketplace().where(eq(orders.id, req.params.id));
      if (!order) throw notFound("Order");
      const items = await db
        .select({ ...getTableColumns(orderItems), variant: variants, product: products })
        .from(orderItems)
        .leftJoin(variants, eq(variants.id, orderItems.variantId))
        .leftJoin(products, eq(products.id, variants.productId))
        .where(eq(orderItems.orderId, order.id))
        .orderBy(asc(orderItems.position));
      return { ...order, items };
    });

    app.patch("/orders/:id", { config: { access: "orders.manage" }, schema: { params: idParams, body: orderUpdate } }, async (req) => {
      const [row] = await db.update(orders).set(req.body).where(eq(orders.id, req.params.id)).returning();
      if (!row) throw notFound("Order");
      return row;
    });

    /** Moves an order along. Cancelling puts its items back into stock; a return does when `restock` is true. */
    app.post("/orders/:id/status", { config: { access: "orders.manage" }, schema: { params: idParams, body: orderStatusChange } }, (req) =>
      db.transaction(async (tx) => {
        const { status, trackingNumber, restock } = req.body;
        // Locked so that cancelling twice at once can't put the items back twice.
        const [order] = await tx.select().from(orders).where(eq(orders.id, req.params.id)).for("update");
        if (!order) throw notFound("Order");
        if (!nextStatuses[order.status].includes(status)) {
          throw conflict(`This order is ${order.status}, so it can't be changed to ${status}.`);
        }
        if (status === "cancelled" || (status === "returned" && restock)) {
          const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
          // A deleted variant has no stock to go back to.
          const kept = items.flatMap(({ variantId, quantity }) => (variantId ? [{ variantId, quantity }] : []));
          for (const { variantId, quantity } of byVariant(kept)) {
            await changeStock(tx, variantId, {
              delta: quantity,
              reason: status,
              note: `Order #${order.number}`,
              orderId: order.id,
            });
          }
        }
        const [row] = await tx
          .update(orders)
          .set({ status, trackingNumber })
          .where(eq(orders.id, order.id))
          .returning();
        return row;
      }),
    );
  };
