import type { FastifyRequest } from "fastify";
import { can, inScope, type Scope } from "./access.ts";
import { sql, type Db, type Sql } from "./db/index.ts";
import { orderStatuses, type OrderStatus } from "./schemas.ts";
import { timeZone } from "./time-zone.ts";

type Sales = { units: number; sales: number; revenue: { currency: string; cents: number }[] };

/** Today's date where the API runs. */
export const today = sql`(now() at time zone ${timeZone})::date`;

/** Midnight, `n` days ago. */
export const daysAgo = (n: number) =>
  sql`(((now() at time zone ${timeZone})::date - ${n}::int)::timestamp at time zone ${timeZone})`;

/**
 * Orders placed in the last `days` days and in the same number of days before that, by the status they
 * have now, with the number placed on each day.
 */
export async function orderSummary(db: Db, scope: Scope, days: number) {
  const [byStatus, daily] = await Promise.all([
    db.$queryRaw<{ status: OrderStatus; current: number; previous: number }[]>`
      select
        status,
        (count(*) filter (where created_at >= ${daysAgo(days - 1)}))::int as current,
        (count(*) filter (where created_at < ${daysAgo(days - 1)}))::int as previous
      from orders
      where created_at >= ${daysAgo(2 * days - 1)} and ${inScope(sql`marketplace_id`, scope)}
      group by status
    `,
    db.$queryRaw<{ date: string; orders: number }[]>`
      select to_char(day, 'YYYY-MM-DD') as date, count(o.id)::int as orders
      from generate_series(
        (now() at time zone ${timeZone})::date - (${days}::int - 1),
        (now() at time zone ${timeZone})::date,
        interval '1 day'
      ) as day
      left join orders o
        on o.created_at >= day at time zone ${timeZone}
        and o.created_at < (day + interval '1 day') at time zone ${timeZone}
        and ${inScope(sql`o.marketplace_id`, scope)}
      group by day
      order by day
    `,
  ]);
  const counts = (period: "current" | "previous") =>
    Object.fromEntries(
      orderStatuses.map((s) => [s, byStatus.find((r) => r.status === s)?.[period] ?? 0]),
    ) as Record<OrderStatus, number>;
  return { current: counts("current"), previous: counts("previous"), daily };
}

/** Units added and removed on each of the last `days` days, for everything or for one product. */
export function dailyStock(db: Db, scope: Scope, days: number, productId?: string) {
  const ofProduct = productId ? sql`and product_id = ${productId}` : sql``;
  return db.$queryRaw<{ date: string; added: number; removed: number }[]>`
    select
      to_char(day, 'YYYY-MM-DD') as date,
      coalesce(sum(m.delta) filter (where m.delta > 0), 0)::float8 as added,
      coalesce(-sum(m.delta) filter (where m.delta < 0), 0)::float8 as removed
    from generate_series(
      (now() at time zone ${timeZone})::date - (${days}::int - 1),
      (now() at time zone ${timeZone})::date,
      interval '1 day'
    ) as day
    left join stock_movements m
      on m.created_at >= day at time zone ${timeZone}
      and m.created_at < (day + interval '1 day') at time zone ${timeZone}
      and m.variant_id in (
        select id from variants where ${inScope(sql`marketplace_id`, scope)} ${ofProduct}
      )
    group by day
    order by day
  `;
}

const keys = { marketplace: sql`p.marketplace_id`, product: sql`p.id`, variant: sql`v.id` } satisfies Record<
  string,
  Sql
>;

/**
 * Sales in the last `days` days and in the same number of days before that. Returns a function
 * that reads the totals of one marketplace, product or variant. Cancelled orders don't count, and an
 * order counts as one sale however many items it has.
 */
export async function salesBy(db: Db, scope: Scope, key: keyof typeof keys, days: number, productId?: string) {
  const rows = await db.$queryRaw<{
    id: string;
    current: boolean;
    currency: string;
    units: number;
    sales: number;
    cents: number;
  }[]>`
    select
      ${keys[key]} as id,
      m.created_at >= ${daysAgo(days - 1)} as current,
      m.currency,
      (-sum(m.delta))::float8 as units,
      count(distinct coalesce(m.order_id, m.id))::int as sales,
      (-sum(m.delta::bigint * m.price_cents))::float8 as cents
    ${soldItems(daysAgo(2 * days - 1), scope)}
      ${productId ? sql`and p.id = ${productId}` : sql``}
    group by 1, 2, 3
    order by m.currency
  `;
  return (id: string, period: "current" | "previous"): Sales => {
    const own = rows.filter((r) => r.id === id && r.current === (period === "current"));
    return {
      units: own.reduce((n, r) => n + r.units, 0),
      sales: own.reduce((n, r) => n + r.sales, 0),
      revenue: own.map(({ currency, cents }) => ({ currency, cents })),
    };
  };
}

/** Takes the revenue out of sales figures, unless the user may see it. */
export const withRevenueFor = (req: FastifyRequest) => (sales: Sales) =>
  can(req, "sales.view") ? sales : { ...sales, revenue: [] };

/**
 * The "from" and "where" of every query about sales: the units sold since a moment, with their variant `v`,
 * product `p` and order `o`. Cancelled orders don't count. Returns aren't taken off.
 */
export const soldItems = (since: Sql, scope: Scope, join = sql``) => sql`
  from stock_movements m
  join variants v on v.id = m.variant_id
  join products p on p.id = v.product_id
  ${join}
  left join orders o on o.id = m.order_id
  where m.reason = 'sold'
    and o.status is distinct from 'cancelled'
    and m.created_at >= ${since}
    and ${inScope(sql`p.marketplace_id`, scope)}
`;

/** The currencies `sold` is in, most used first, and the one to show: the one wanted, if it is among them. */
export async function reportCurrency(db: Db, sold: Sql, wanted: string | undefined) {
  const rows = await db.$queryRaw<{ currency: string }[]>`
    select m.currency ${sold}
    group by m.currency
    order by -sum(m.delta::bigint * m.price_cents) desc, m.currency
  `;
  const currencies = rows.map((r) => r.currency);
  return { currencies, currency: currencies.find((c) => c === wanted) ?? currencies[0] };
}
