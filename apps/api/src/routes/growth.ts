import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { can, inScope, scopeOf, workspaceOf } from "../access.ts";
import { sql, type Db, type Sql } from "../db/index.ts";
import { HttpError } from "../errors.ts";
import { Prisma } from "../generated/prisma/client.ts";
import { daysAgo, reportCurrency, soldItems, today } from "../reports.ts";
import { channelQuery, reportParams } from "../schemas.ts";
import { timeZone } from "../time-zone.ts";

/** What each report shows, which takes a permission besides the one to download. */
const reportNeeds = {
  sales: "sales.view",
  orders: "orders.view",
  inventory: "products.view",
  advertising: "ads.view",
} as const;

const MONTHS = 12;
/** How many products to list as growing, and as slowing. */
const MOVERS = 5;

type Totals = { revenue: number; units: number; orders: number };
type Mover = {
  id: string;
  name: string;
  image: string | null;
  marketplace: { id: string; name: string; channel: string };
  current: number;
  previous: number;
};

/** Cents as an amount a spreadsheet can add up. */
const amount = (cents: Sql) => sql`(${cents})::float8 / 100`;
const dayOf = (column: Sql) => sql`to_char(${column} at time zone ${timeZone}, 'YYYY-MM-DD')`;

export const growthRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /**
     * Totals for the last `days` days and for the same number of days before that, the products whose revenue
     * moved most between the two, and revenue for each of the last twelve months.
     */
    app.get("/growth", { config: { access: "sales.view" }, schema: { querystring: channelQuery } }, async (req) => {
      const { days, marketplaces: chosen } = req.query;
      const scope = scopeOf(req, chosen);
      const firstMonth = sql`(date_trunc('month', ${today}::timestamp) - ${MONTHS - 1} * interval '1 month')`;
      const sold = soldItems(sql`${firstMonth} at time zone ${timeZone}`, scope);
      const { currencies, currency: used } = await reportCurrency(db, sold, req.query.currency);
      const currency = used ?? workspaceOf(req).currency;
      const isCurrent = sql`m.created_at >= ${daysAgo(days - 1)}`;
      const inPeriods = sql`${sold} and m.currency = ${currency} and m.created_at >= ${daysAgo(2 * days - 1)}`;
      const cents = sql`-m.delta::bigint * m.price_cents`;

      const [totals, months, movers] = await Promise.all([
        db.$queryRaw<(Totals & { current: boolean })[]>`
          select
            ${isCurrent} as current,
            sum(${cents})::float8 as revenue,
            (-sum(m.delta))::float8 as units,
            count(distinct coalesce(m.order_id, m.id))::int as orders
          ${inPeriods}
          group by 1
        `,
        db.$queryRaw<{ month: string; revenue: number; units: number }[]>`
          with by_month as (
            select
              date_trunc('month', m.created_at at time zone ${timeZone}) as starts,
              sum(${cents}) as revenue,
              -sum(m.delta) as units
            ${sold} and m.currency = ${currency}
            group by 1
          )
          select
            to_char(month, 'YYYY-MM') as month,
            coalesce(b.revenue, 0)::float8 as revenue,
            coalesce(b.units, 0)::float8 as units
          from generate_series(${firstMonth}, ${today}::timestamp, interval '1 month') as month
          left join by_month b on b.starts = month
          order by month
        `,
        db.$queryRaw<Mover[]>`
          with by_product as (
            select
              p.id,
              coalesce(sum(${cents}) filter (where ${isCurrent}), 0)::float8 as current,
              coalesce(sum(${cents}) filter (where not ${isCurrent}), 0)::float8 as previous
            ${inPeriods}
            group by p.id
          ), ranked as (
            select
              *,
              row_number() over (order by current - previous desc, id) as best,
              row_number() over (order by current - previous, id) as worst
            from by_product
          )
          select
            p.id, p.name, p.images[1] as image,
            json_build_object('id', k.id, 'name', k.name, 'channel', k.channel) as marketplace,
            r.current, r.previous
          from ranked r
          join products p on p.id = r.id
          join marketplaces k on k.id = p.marketplace_id
          where (r.current > r.previous and r.best <= ${MOVERS}) or (r.current < r.previous and r.worst <= ${MOVERS})
          order by abs(r.current - r.previous) desc, p.name
        `,
      ]);
      const read = (current: boolean): Totals => {
        const { revenue = 0, units = 0, orders = 0 } = totals.find((r) => r.current === current) ?? {};
        return { revenue, units, orders };
      };
      return {
        currency,
        currencies,
        current: read(true),
        previous: read(false),
        months,
        growing: movers.filter((p) => p.current > p.previous),
        slowing: movers.filter((p) => p.current < p.previous),
      };
    });

    /**
     * A report's rows, for a spreadsheet. The keys are the column headings. Every currency is included, each
     * row saying which is its own. Stock is as it is now, and the others cover the last `days` days.
     */
    app.get("/reports/:name", { config: { access: "reports.download" }, schema: { params: reportParams, querystring: channelQuery } }, async (req) => {
      const { days, marketplaces: chosen } = req.query;
      const { name } = req.params;
      if (!can(req, reportNeeds[name])) throw new HttpError(403, "Your role doesn't allow this report.");
      const scope = scopeOf(req, chosen);
      const since = daysAgo(days - 1);
      const queries = {
        sales: () => ({
          columns: {
            Date: dayOf(sql`m.created_at`),
            Marketplace: sql`k.name`,
            Product: sql`p.name`,
            SKU: sql`v.sku`,
            Order: sql`o.number`,
            Units: sql`-m.delta`,
            Currency: sql`m.currency`,
            "Unit price": amount(sql`m.price_cents`),
            Revenue: amount(sql`-m.delta::bigint * m.price_cents`),
            "Unit cost": amount(sql`m.cost_cents`),
            "Gross profit": amount(sql`-m.delta::bigint * (m.price_cents - m.cost_cents)`),
          },
          from: sql`${soldItems(since, scope, sql`join marketplaces k on k.id = p.marketplace_id`)}
          order by m.created_at desc, v.sku`,
        }),
        orders: () => ({
          columns: {
            Date: dayOf(sql`o.created_at`),
            Order: sql`o.number`,
            "Marketplace order number": sql`o.reference`,
            Marketplace: sql`k.name`,
            Status: sql`case o.status when 'new' then 'pending' else o.status::text end`,
            Customer: sql`o.customer_name`,
            Country: sql`o.country`,
            City: sql`o.city`,
            "Tracking number": sql`o.tracking_number`,
            Units: sql`coalesce(i.units, 0)::float8`,
            Currency: sql`o.currency`,
            Total: amount(sql`coalesce(i.cents, 0)`),
          },
          from: sql`from orders o
          join marketplaces k on k.id = o.marketplace_id
          left join (
            select order_id, sum(quantity) as units, sum(quantity::bigint * price_cents) as cents
            from order_items group by order_id
          ) i on i.order_id = o.id
          where o.created_at >= ${since} and ${inScope(sql`o.marketplace_id`, scope)}
          order by o.number desc`,
        }),
        inventory: () => ({
          columns: {
            Marketplace: sql`k.name`,
            Product: sql`p.name`,
            SKU: sql`v.sku`,
            Barcode: sql`v.barcode`,
            Status: sql`p.status::text`,
            Stock: sql`v.stock`,
            "Low at": sql`v.low_stock_at`,
            Currency: sql`v.currency`,
            "Selling price": amount(sql`v.price_cents`),
            "Unit cost": amount(sql`v.cost_cents`),
            "Value at selling price": amount(sql`v.stock::bigint * v.price_cents`),
          },
          from: sql`from variants v
          join products p on p.id = v.product_id
          join marketplaces k on k.id = v.marketplace_id
          where ${inScope(sql`v.marketplace_id`, scope)}
          order by k.created_at, p.name, p.id, v.position`,
        }),
        advertising: () => ({
          columns: {
            Date: sql`to_char(d.date, 'YYYY-MM-DD')`,
            Campaign: sql`c.name`,
            Marketplace: sql`k.name`,
            Currency: sql`c.currency`,
            "Ad spend": amount(sql`d.spend_cents`),
            "Ad sales": amount(sql`d.sales_cents`),
            Clicks: sql`d.clicks`,
            Conversions: sql`d.conversions`,
          },
          from: sql`from campaign_days d
          join campaigns c on c.id = d.campaign_id
          join marketplaces k on k.id = c.marketplace_id
          where d.date > ${today} - ${days}::int and ${inScope(sql`c.marketplace_id`, scope)}
          order by d.date desc, c.name`,
        }),
      };
      const { columns: values, from } = queries[name]();
      const columns = Object.keys(values).filter((c) => c !== "Unit cost" || can(req, "sales.view"));
      const selected = Object.entries<Sql>(values).map(([heading, value]) => sql`${value} as ${Prisma.raw(`"${heading}"`)}`);
      const rows = await db.$queryRaw<Record<string, string | number | null>[]>`select ${Prisma.join(selected)} ${from}`;
      return { columns, rows: rows.map((row) => columns.map((c) => row[c] ?? "")) };
    });
  };
