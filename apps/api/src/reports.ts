import { sql, type SQL } from "drizzle-orm";
import type { Db } from "./db/index.ts";
import { products, stockMovements, variants } from "./db/schema.ts";
import { timeZone } from "./time-zone.ts";

type Sales = { units: number; sales: number; revenue: { currency: string; cents: number }[] };

/** Midnight, `n` days ago. */
const daysAgo = (n: number) =>
  sql`(((now() at time zone ${timeZone})::date - ${n}::int)::timestamp at time zone ${timeZone})`;

/** Units added and removed on each of the last `days` days, for everything or for one product. */
export async function dailyStock(db: Db, days: number, productId?: string) {
  const ofProduct = productId
    ? sql`and m.variant_id in (select id from ${variants} where product_id = ${productId})`
    : sql``;
  const { rows } = await db.execute<{ date: string; added: number; removed: number }>(sql`
    select
      to_char(day, 'YYYY-MM-DD') as date,
      coalesce(sum(m.delta) filter (where m.delta > 0), 0)::float8 as added,
      coalesce(-sum(m.delta) filter (where m.delta < 0), 0)::float8 as removed
    from generate_series(
      (now() at time zone ${timeZone})::date - (${days}::int - 1),
      (now() at time zone ${timeZone})::date,
      interval '1 day'
    ) as day
    left join ${stockMovements} m
      on m.created_at >= day at time zone ${timeZone}
      and m.created_at < (day + interval '1 day') at time zone ${timeZone}
      ${ofProduct}
    group by day
    order by day
  `);
  return rows;
}

const keys = { marketplace: sql`p.marketplace_id`, product: sql`p.id`, variant: sql`v.id` } satisfies Record<
  string,
  SQL
>;

/**
 * Sales in the last `days` days and in the same number of days before that. Returns a function
 * that reads the totals of one marketplace, product or variant.
 */
export async function salesBy(db: Db, key: keyof typeof keys, days: number, productId?: string) {
  const { rows } = await db.execute<{
    id: string;
    current: boolean;
    currency: string;
    units: number;
    sales: number;
    cents: number;
  }>(sql`
    select
      ${keys[key]} as id,
      m.created_at >= ${daysAgo(days - 1)} as current,
      m.currency,
      (-sum(m.delta))::float8 as units,
      count(*)::int as sales,
      (-sum(m.delta::bigint * m.price_cents))::float8 as cents
    from ${stockMovements} m
    join ${variants} v on v.id = m.variant_id
    join ${products} p on p.id = v.product_id
    where m.reason = 'sold' and m.created_at >= ${daysAgo(2 * days - 1)}
      ${productId ? sql`and p.id = ${productId}` : sql``}
    group by 1, 2, 3
    order by m.currency
  `);
  return (id: string, period: "current" | "previous"): Sales => {
    const own = rows.filter((r) => r.id === id && r.current === (period === "current"));
    return {
      units: own.reduce((n, r) => n + r.units, 0),
      sales: own.reduce((n, r) => n + r.sales, 0),
      revenue: own.map(({ currency, cents }) => ({ currency, cents })),
    };
  };
}
