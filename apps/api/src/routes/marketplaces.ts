import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import type { Db } from "../db/index.ts";
import { marketplaces, products, variants } from "../db/schema.ts";
import { notFound } from "../errors.ts";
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
    app.get("/marketplaces", () => withTotals(db));

    app.get("/marketplaces/:id", { schema: { params: idParams } }, async (req) => {
      const [row] = await withTotals(db).where(eq(marketplaces.id, req.params.id));
      if (!row) throw notFound("Marketplace");
      return row;
    });

    app.post("/marketplaces", { schema: { body: marketplaceCreate } }, async (req, reply) => {
      const [row] = await db.insert(marketplaces).values(req.body).returning();
      return reply.code(201).send(row);
    });

    app.patch("/marketplaces/:id", { schema: { params: idParams, body: marketplaceUpdate } }, async (req) => {
      const [row] = await db.update(marketplaces).set(req.body).where(eq(marketplaces.id, req.params.id)).returning();
      if (!row) throw notFound("Marketplace");
      return row;
    });

    app.delete("/marketplaces/:id", { schema: { params: idParams } }, async (req, reply) => {
      const rows = await db.delete(marketplaces).where(eq(marketplaces.id, req.params.id)).returning();
      if (!rows.length) throw notFound("Marketplace");
      return reply.code(204).send();
    });
  };
