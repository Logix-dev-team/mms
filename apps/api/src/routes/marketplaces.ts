import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { can, workspaceOf } from "../access.ts";
import type { Db } from "../db/index.ts";
import { connections, marketplaces, products, variants } from "../db/schema.ts";
import { conflict, notFound } from "../errors.ts";
import { idParams, marketplaceCreate, marketplaceUpdate } from "../schemas.ts";

/** Marketplaces with their stock totals. Archived products don't count. */
function withTotals(db: Db) {
  return db
    .select({
      id: marketplaces.id,
      name: marketplaces.name,
      channel: marketplaces.channel,
      description: marketplaces.description,
      currency: marketplaces.currency,
      createdAt: marketplaces.createdAt,
      productCount: sql`count(distinct ${products.id})`.mapWith(Number),
      variantCount: count(variants.id),
      units: sql`coalesce(sum(${variants.stock}), 0)`.mapWith(Number),
      // One total per currency, since amounts in different currencies can't be added up.
      values: sql<{ currency: string; cents: number }[]>`(
        select coalesce(json_agg(t order by t.currency), '[]')
        from (
          select v.currency, sum(v.stock::bigint * v.price_cents) as cents
          from ${variants} v
          join ${products} p on p.id = v.product_id
          where p.marketplace_id = ${marketplaces.id} and p.status <> 'archived'
          group by v.currency
        ) t
      )`,
      lowCount:
        sql`count(*) filter (where ${variants.stock} > 0 and ${variants.stock} <= ${variants.lowStockAt})`.mapWith(
          Number,
        ),
      outCount: sql`count(*) filter (where ${variants.stock} = 0)`.mapWith(Number),
    })
    .from(marketplaces)
    .leftJoin(products, and(eq(products.marketplaceId, marketplaces.id), ne(products.status, "archived")))
    .leftJoin(variants, eq(variants.productId, products.id))
    .groupBy(marketplaces.id)
    .orderBy(desc(marketplaces.createdAt));
}

export const marketplaceRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    app.get("/marketplaces", { config: { access: "member" } }, async (req) => {
      const rows = await withTotals(db).where(eq(marketplaces.workspaceId, workspaceOf(req).id));
      // Every form and filter needs the names, but the stock is for those who may see it.
      return can(req, "products.view")
        ? rows
        : rows.map((m) => ({ ...m, productCount: 0, variantCount: 0, units: 0, values: [], lowCount: 0, outCount: 0 }));
    });

    app.get("/marketplaces/:id", { config: { access: "products.view" }, schema: { params: idParams } }, async (req) => {
      const [row] = await withTotals(db).where(eq(marketplaces.id, req.params.id));
      if (!row) throw notFound("Marketplace");
      return row;
    });

    app.post("/marketplaces", { config: { access: "marketplaces.manage" }, schema: { body: marketplaceCreate } }, async (req, reply) => {
      const [row] = await db.insert(marketplaces).values({ ...req.body, workspaceId: workspaceOf(req).id }).returning();
      return reply.code(201).send(row);
    });

    app.patch("/marketplaces/:id", { config: { access: "marketplaces.manage" }, schema: { params: idParams, body: marketplaceUpdate } }, async (req) => {
      if (req.body.channel && req.body.channel !== "amazon" && (await db.$count(connections, eq(connections.marketplaceId, req.params.id)))) {
        throw conflict("This marketplace is connected to Amazon. Disconnect it first.");
      }
      const [row] = await db.update(marketplaces).set(req.body).where(eq(marketplaces.id, req.params.id)).returning();
      if (!row) throw notFound("Marketplace");
      return row;
    });

    app.delete("/marketplaces/:id", { config: { access: "marketplaces.manage" }, schema: { params: idParams } }, async (req, reply) => {
      const rows = await db.delete(marketplaces).where(eq(marketplaces.id, req.params.id)).returning();
      if (!rows.length) throw notFound("Marketplace");
      return reply.code(204).send();
    });
  };
