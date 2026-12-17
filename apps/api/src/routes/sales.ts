import { sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf, workspaceOf } from "../access.ts";
import type { Db } from "../db/index.ts";
import { marketplaces } from "../db/schema.ts";
import { daysAgo, reportCurrency, soldItems, today } from "../reports.ts";
import { channelQuery } from "../schemas.ts";
import { timeZone } from "../time-zone.ts";

type Figures = {
  revenue: number;
  units: number;
  orders: number;
  /** Over the units whose cost was known, which brought in `costedRevenue`. */
  profit: number;
  costedRevenue: number;
};
const none: Figures = { revenue: 0, units: 0, orders: 0, profit: 0, costedRevenue: 0 };

export const salesRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /**
     * Revenue and profit per marketplace in the last `days` days and in the same number of days before
     * that, and revenue per day. Cancelled orders don't count. Returns aren't taken off.
     */
    app.get("/sales", { config: { access: "sales.view" }, schema: { querystring: channelQuery } }, async (req) => {
      const { days, marketplaces: chosen } = req.query;
      const scope = scopeOf(req, chosen);
      const sold = soldItems(daysAgo(2 * days - 1), scope);
      const { currencies, currency: used } = await reportCurrency(db, sold, req.query.currency);
      const places = await db.execute<{ id: string; name: string; channel: string; currency: string }>(sql`
        select id, name, channel, currency from ${marketplaces}
        where ${inScope(sql`id`, scope)}
        order by channel = 'warehouse', created_at
      `);
      const currency = used ?? places.rows[0]?.currency ?? workspaceOf(req).currency;

      const [figures, daily] = await Promise.all([
        db.execute<Figures & { id: string; current: boolean }>(sql`
          select
            p.marketplace_id as id,
            m.created_at >= ${daysAgo(days - 1)} as current,
            (-sum(m.delta::bigint * m.price_cents))::float8 as revenue,
            (-sum(m.delta))::float8 as units,
            count(distinct coalesce(m.order_id, m.id))::int as orders,
            coalesce(-sum(m.delta::bigint * (m.price_cents - m.cost_cents)), 0)::float8 as profit,
            coalesce(-sum(m.delta::bigint * m.price_cents) filter (where m.cost_cents is not null), 0)::float8
              as "costedRevenue"
          ${sold} and m.currency = ${currency}
          group by 1, 2
        `),
        db.execute<{ date: string; current: number; previous: number }>(sql`
          with by_day as (
            select (m.created_at at time zone ${timeZone})::date as date, -sum(m.delta::bigint * m.price_cents) as cents
            ${sold} and m.currency = ${currency}
            group by 1
          )
          select
            to_char(day, 'YYYY-MM-DD') as date,
            coalesce(c.cents, 0)::float8 as current,
            coalesce(b.cents, 0)::float8 as previous
          from generate_series(${today} - (${days}::int - 1), ${today}, interval '1 day') as day
          left join by_day c on c.date = day::date
          left join by_day b on b.date = day::date - ${days}::int
          order by day
        `),
      ]);
      const read = (id: string, current: boolean): Figures => {
        const row = figures.rows.find((r) => r.id === id && r.current === current);
        if (!row) return none;
        const { id: _id, current: _current, ...own } = row;
        return own;
      };
      return {
        currency,
        currencies,
        marketplaces: places.rows
          .map(({ id, name, channel }) => ({ id, name, channel, current: read(id, true), previous: read(id, false) }))
          // A warehouse only shows up if something was sold straight from it.
          .filter((m) => m.channel !== "warehouse" || m.current.orders || m.previous.orders),
        daily: daily.rows,
      };
    });
  };
