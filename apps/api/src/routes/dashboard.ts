import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { ofScope, scopeOf, type Scope } from "../access.ts";
import type { Db } from "../db/index.ts";
import { periodQuery, movementQuery } from "../schemas.ts";
import { dailyStock } from "../reports.ts";

export const dashboardRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const withPlace = { product: true, marketplace: { select: { id: true, name: true } } } as const;

    async function movements(scope: Scope, take: number, skip = 0) {
      const rows = await db.stockMovement.findMany({
        where: { variant: { marketplace: ofScope(scope) } },
        select: {
          id: true,
          delta: true,
          stockAfter: true,
          reason: true,
          note: true,
          createdAt: true,
          variant: { include: withPlace },
        },
        orderBy: [{ createdAt: "desc" }, { variant: { position: "asc" } }],
        take,
        skip,
      });
      return rows.map(({ variant: { product, marketplace, ...variant }, ...movement }) => ({
        ...movement,
        variant,
        product,
        marketplace,
      }));
    }

    /** Every stock change, newest first. */
    app.get("/movements", { config: { access: "products.view" }, schema: { querystring: movementQuery } }, async (req) => {
      const { page, pageSize } = req.query;
      const scope = scopeOf(req);
      const [total, items] = await Promise.all([
        db.stockMovement.count({ where: { variant: { marketplace: ofScope(scope) } } }),
        movements(scope, pageSize, (page - 1) * pageSize),
      ]);
      return { total, page, pageSize, items };
    });

    /** What the dashboard shows besides the marketplace totals from GET /marketplaces. */
    app.get("/dashboard", { config: { access: "products.view" }, schema: { querystring: periodQuery } }, async (req) => {
      const scope = scopeOf(req);
      const [daily, restock, recent] = await Promise.all([
        dailyStock(db, scope, req.query.days),
        db.variant.findMany({
          where: {
            marketplace: ofScope(scope),
            product: { status: { not: "archived" } },
            // A variant that is out counts even when its low stock level is 0.
            stock: { lte: db.variant.fields.lowStockAt },
          },
          include: withPlace,
          orderBy: [{ stock: "asc" }, { product: { name: "asc" } }, { position: "asc" }],
          take: 6,
        }),
        movements(scope, 6),
      ]);
      return {
        daily,
        restock: restock.map(({ product, marketplace, ...variant }) => ({ variant, product, marketplace })),
        recent,
      };
    });
  };
