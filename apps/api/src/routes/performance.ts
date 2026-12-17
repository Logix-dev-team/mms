import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf } from "../access.ts";
import { sql, type Db } from "../db/index.ts";
import { salesBy, withRevenueFor } from "../reports.ts";
import { periodQuery } from "../schemas.ts";

export const performanceRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /**
     * Sales per marketplace in the last `days` days and in the same number of days before that,
     * plus the products whose stock needs the most attention.
     */
    app.get("/performance", { config: { access: "products.view" }, schema: { querystring: periodQuery } }, async (req) => {
      const scope = scopeOf(req);
      const [sales, worst, all] = await Promise.all([
        salesBy(db, scope, "marketplace", req.query.days),
        db.$queryRaw<{ id: string; marketplace: string; total: number; inStock: number; out: number }[]>`
          select * from (
            select
              p.id, p.name, m.name as marketplace,
              count(*)::int as total,
              (count(*) filter (where v.stock > v.low_stock_at))::int as "inStock",
              (count(*) filter (where v.stock = 0))::int as out
            from products p
            join variants v on v.product_id = p.id
            join marketplaces m on m.id = p.marketplace_id
            where ${inScope(sql`p.marketplace_id`, scope)} and p.status <> 'archived'
            group by p.id, m.id
          ) health
          order by "inStock"::float8 / total, name
          limit 6
        `,
        db.marketplace.findMany({ where: { workspaceId: scope.workspaceId }, select: { id: true } }),
      ]);
      const products = await db.product.findMany({ where: { id: { in: worst.map((w) => w.id) } } });
      const shown = withRevenueFor(req);
      return {
        marketplaces: all.map(({ id }) => ({ id, current: shown(sales(id, "current")), previous: shown(sales(id, "previous")) })),
        health: worst.flatMap(({ id, marketplace, total, inStock, out }) => {
          const product = products.find((p) => p.id === id);
          return product ? [{ product, marketplace, total, inStock, out, low: total - inStock - out }] : [];
        }),
      };
    });
  };
