import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { ofScope, scopeOf } from "../access.ts";
import { containing, lockRow, type Db } from "../db/index.ts";
import { conflict, HttpError, notFound } from "../errors.ts";
import type { Prisma } from "../generated/prisma/client.ts";
import { placeOrder, putBack } from "../orders.ts";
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

/** Where an order can go from each status. Cancelled and returned are final, since they can put units back into stock. */
const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  new: ["shipped", "delivered", "cancelled"],
  // Going back is for mistakes.
  shipped: ["new", "delivered", "returned"],
  delivered: ["shipped", "returned"],
  cancelled: [],
  returned: [],
};

/** A search for "#1042" or "1042" finds that order. Anything that can't be one of our numbers finds none. */
function orderNumber(q: string) {
  const digits = q.replace(/^#/, "");
  return /^[1-9]\d{0,8}$/.test(digits) ? [{ number: Number(digits) }] : [];
}

export const orderRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const marketplace = { select: { id: true, name: true, channel: true } } as const;

    /** Orders from every marketplace, or from the one given, newest first. */
    app.get("/orders", { config: { access: "orders.view" }, schema: { querystring: orderQuery } }, async (req) => {
      const { marketplace: chosen, q, status, page, pageSize } = req.query;
      const where: Prisma.OrderWhereInput = {
        marketplace: ofScope(scopeOf(req, chosen ? [chosen] : undefined)),
        status,
        ...(q && {
          OR: [
            ...orderNumber(q),
            { reference: containing(q) },
            { customerName: containing(q) },
            { customerPhone: containing(q) },
            { trackingNumber: containing(q) },
            { city: containing(q) },
            { items: { some: { OR: [{ sku: containing(q) }, { productName: containing(q) }] } } },
          ],
        }),
      };
      const [total, items] = await Promise.all([
        db.order.count({ where }),
        db.order.findMany({
          where,
          include: { marketplace, items: { orderBy: { position: "asc" } } },
          orderBy: [{ createdAt: "desc" }, { number: "desc" }],
          take: pageSize,
          skip: (page - 1) * pageSize,
        }),
      ]);
      return { total, page, pageSize, items };
    });

    /** Order counts for the Orders page. */
    app.get("/orders/summary", { config: { access: "orders.view" }, schema: { querystring: periodQuery } }, (req) => orderSummary(db, scopeOf(req), req.query.days));

    /** Records an order and takes its items out of stock. Nothing is saved when any item is short. */
    app.post("/marketplaces/:id/orders", { config: { access: "orders.manage" }, schema: { params: idParams, body: orderCreate } }, async (req, reply) => {
      const { items, ...fields } = req.body;
      const created = await db.$transaction(async (tx) => {
        const marketplace = await tx.marketplace.findUnique({ where: { id: req.params.id } });
        if (!marketplace) throw notFound("Marketplace");

        const found = await tx.variant.findMany({
          where: { marketplaceId: marketplace.id, id: { in: items.map((i) => i.variantId) } },
          include: { product: true },
        });
        const lines = items.map((item) => {
          const variant = found.find((v) => v.id === item.variantId);
          if (!variant) throw new HttpError(400, "One of the items isn't sold in this marketplace.");
          return { variant, product: variant.product, ...item, priceCents: item.priceCents ?? variant.priceCents };
        });
        return placeOrder(tx, marketplace, fields, lines);
      });
      return reply.code(201).send(created);
    });

    /** One order. Each item comes with its product and variant as they are now, or null once deleted. */
    app.get("/orders/:id", { config: { access: "orders.view" }, schema: { params: idParams } }, async (req) => {
      const order = await db.order.findUnique({
        where: { id: req.params.id },
        include: {
          marketplace,
          items: { include: { variant: { include: { product: true } } }, orderBy: { position: "asc" } },
        },
      });
      if (!order) throw notFound("Order");
      return {
        ...order,
        items: order.items.map(({ variant: found, ...item }) => {
          if (!found) return { ...item, variant: null, product: null };
          const { product, ...variant } = found;
          return { ...item, variant, product };
        }),
      };
    });

    app.patch("/orders/:id", { config: { access: "orders.manage" }, schema: { params: idParams, body: orderUpdate } }, async (req) => {
      const [row] = await db.order.updateManyAndReturn({ where: { id: req.params.id }, data: req.body });
      if (!row) throw notFound("Order");
      return row;
    });

    /** Moves an order along. Cancelling puts its items back into stock; a return does when `restock` is true. */
    app.post("/orders/:id/status", { config: { access: "orders.manage" }, schema: { params: idParams, body: orderStatusChange } }, (req) =>
      db.$transaction(async (tx) => {
        const { status, trackingNumber, restock } = req.body;
        // Locked so that cancelling twice at once can't put the items back twice.
        await lockRow(tx, "orders", req.params.id);
        const order = await tx.order.findUnique({ where: { id: req.params.id } });
        if (!order) throw notFound("Order");
        if (!nextStatuses[order.status].includes(status)) {
          throw conflict(`This order is ${order.status}, so it can't be changed to ${status}.`);
        }
        if (status === "cancelled" || (status === "returned" && restock)) {
          await putBack(tx, order, status);
        }
        return tx.order.update({ where: { id: order.id }, data: { status, trackingNumber } });
      }),
    );
  };
