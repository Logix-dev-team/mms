import { asc, eq, getTableColumns, ne, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import type { Db } from "../db/index.ts";
import { marketplaces, products, variants } from "../db/schema.ts";
import { salesBy } from "../reports.ts";
import { periodQuery } from "../schemas.ts";

export const performanceRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /**
     * Sales per marketplace in the last `days` days and in the same number of days before that,
     * plus the products whose stock needs the most attention.
     */
    app.get("/performance", { schema: { querystring: periodQuery } }, async (req) => {
      const inStock = sql<number>`count(*) filter (where ${variants.stock} > ${variants.lowStockAt})`.mapWith(Number);
      const out = sql<number>`count(*) filter (where ${variants.stock} = 0)`.mapWith(Number);
      const total = sql<number>`count(*)`.mapWith(Number);
      const health = db
        .select({ product: getTableColumns(products), marketplace: marketplaces.name, total, inStock, out })
        .from(products)
        .innerJoin(variants, eq(variants.productId, products.id))
        .innerJoin(marketplaces, eq(marketplaces.id, products.marketplaceId))
        .where(ne(products.status, "archived"))
        .groupBy(products.id, marketplaces.id)
        .orderBy(sql`${inStock}::float8 / ${total}`, asc(products.name))
        .limit(6);

      const [sales, healthRows, all] = await Promise.all([
        salesBy(db, "marketplace", req.query.days),
        health,
        db.select({ id: marketplaces.id }).from(marketplaces),
      ]);
      return {
        marketplaces: all.map(({ id }) => ({ id, current: sales(id, "current"), previous: sales(id, "previous") })),
        health: healthRows.map((h) => ({ ...h, low: h.total - h.inStock - h.out })),
      };
    });
  };
