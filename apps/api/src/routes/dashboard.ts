import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf, type Scope } from "../access.ts";
import type { Db } from "../db/index.ts";
import { marketplaces, products, stockMovements, variants } from "../db/schema.ts";
import { periodQuery, movementQuery } from "../schemas.ts";
import { dailyStock } from "../reports.ts";

export const dashboardRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const movements = (scope: Scope) =>
      db
        .select({
          id: stockMovements.id,
          delta: stockMovements.delta,
          stockAfter: stockMovements.stockAfter,
          reason: stockMovements.reason,
          note: stockMovements.note,
          createdAt: stockMovements.createdAt,
          variant: variants,
          product: products,
          marketplace: { id: marketplaces.id, name: marketplaces.name },
        })
        .from(stockMovements)
        .innerJoin(variants, eq(variants.id, stockMovements.variantId))
        .innerJoin(products, eq(products.id, variants.productId))
        .innerJoin(marketplaces, eq(marketplaces.id, products.marketplaceId))
        .where(eq(marketplaces.workspaceId, scope.workspaceId))
        .orderBy(desc(stockMovements.createdAt), asc(variants.position));

    /** Every stock change, newest first. */
    app.get("/movements", { config: { access: "products.view" }, schema: { querystring: movementQuery } }, async (req) => {
      const { page, pageSize } = req.query;
      const scope = scopeOf(req);
      const own = db.select({ id: variants.id }).from(variants).where(inScope(variants.marketplaceId, scope));
      const [total, items] = await Promise.all([
        db.$count(stockMovements, inArray(stockMovements.variantId, own)),
        movements(scope)
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);
      return { total, page, pageSize, items };
    });

    /** What the dashboard shows besides the marketplace totals from GET /marketplaces. */
    app.get("/dashboard", { config: { access: "products.view" }, schema: { querystring: periodQuery } }, async (req) => {
      const scope = scopeOf(req);
      const restock = db
        .select({
          variant: variants,
          product: products,
          marketplace: { id: marketplaces.id, name: marketplaces.name },
        })
        .from(variants)
        .innerJoin(products, and(eq(products.id, variants.productId), ne(products.status, "archived")))
        .innerJoin(marketplaces, eq(marketplaces.id, products.marketplaceId))
        // A variant that is out counts even when its low stock level is 0.
        .where(and(eq(marketplaces.workspaceId, scope.workspaceId), sql`${variants.stock} <= ${variants.lowStockAt}`))
        .orderBy(asc(variants.stock), asc(products.name), asc(variants.position))
        .limit(6);

      const [daily, restockRows, recent] = await Promise.all([
        dailyStock(db, scope, req.query.days),
        restock,
        movements(scope).limit(6),
      ]);
      return { daily, restock: restockRows, recent };
    });
  };
