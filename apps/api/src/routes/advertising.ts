import { and, eq, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf } from "../access.ts";
import type { Db, Tx } from "../db/index.ts";
import { campaignBudgets, campaignDays, campaigns, marketplaces } from "../db/schema.ts";
import { HttpError, notFound } from "../errors.ts";
import { today } from "../reports.ts";
import { campaignCreate, campaignDay, campaignResults, campaignUpdate, channelQuery, idParams } from "../schemas.ts";

type Results = { spend: number; sales: number; clicks: number; conversions: number };

const MONTHS = 6;

/** The four figures of a campaign's days, added up over the days that match. */
const totals = (when: ReturnType<typeof sql>) => sql`json_build_object(
  'spend', coalesce(sum(d.spend_cents) filter (where ${when}), 0),
  'sales', coalesce(sum(d.sales_cents) filter (where ${when}), 0),
  'clicks', coalesce(sum(d.clicks) filter (where ${when}), 0),
  'conversions', coalesce(sum(d.conversions) filter (where ${when}), 0)
)`;

/** The budget campaign `c` has in a month: the latest one set for that month or an earlier one. */
const budgetIn = (month: ReturnType<typeof sql>) => sql`(
  select b.cents from ${campaignBudgets} b
  where b.campaign_id = c.id and b.month <= ${month}
  order by b.month desc limit 1
)`;

const thisMonth = sql`date_trunc('month', ${today}::timestamp)::date`;

export const advertisingRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const setBudget = (tx: Tx, campaignId: string, { month, cents }: { month: string; cents: number }) =>
      tx
        .insert(campaignBudgets)
        .values({ campaignId, month: `${month}-01`, cents })
        .onConflictDoUpdate({ target: [campaignBudgets.campaignId, campaignBudgets.month], set: { cents } });

    /**
     * Each campaign's results in the last `days` days and in the same number of days before that, what it
     * has used of this month's budget, and budget against spend for the last six months.
     */
    app.get("/advertising", { config: { access: "ads.view" }, schema: { querystring: channelQuery } }, async (req) => {
      const { days, marketplaces: chosen } = req.query;
      const ofChosen = sql`and ${inScope(sql`c.marketplace_id`, scopeOf(req, chosen))}`;
      const { rows: used } = await db.execute<{ currency: string }>(sql`
        select c.currency from ${campaigns} c where true ${ofChosen}
        group by c.currency order by count(*) desc, c.currency
      `);
      const currencies = used.map((r) => r.currency);
      const currency = currencies.find((c) => c === req.query.currency) ?? currencies[0] ?? null;

      const [rows, months] = await Promise.all([
        db.execute<{
          id: string;
          name: string;
          status: "active" | "paused";
          marketplace: { id: string; name: string; channel: string };
          budget: number;
          monthSpend: number;
          current: Results;
          previous: Results;
        }>(sql`
          select
            c.id, c.name, c.status,
            json_build_object('id', m.id, 'name', m.name, 'channel', m.channel) as marketplace,
            coalesce(${budgetIn(thisMonth)}, 0)::float8 as budget,
            coalesce(sum(d.spend_cents) filter (where d.date >= ${thisMonth}), 0)::float8 as "monthSpend",
            ${totals(sql`d.date > ${today} - ${days}::int`)} as current,
            ${totals(sql`d.date <= ${today} - ${days}::int and d.date > ${today} - ${2 * days}::int`)} as previous
          from ${campaigns} c
          join ${marketplaces} m on m.id = c.marketplace_id
          left join ${campaignDays} d on d.campaign_id = c.id
          where c.currency = ${currency} ${ofChosen}
          group by c.id, m.id
        `),
        db.execute<{ month: string; budget: number; spend: number }>(sql`
          select
            to_char(starts, 'YYYY-MM') as month,
            coalesce(sum(${budgetIn(sql`starts::date`)}), 0)::float8 as budget,
            coalesce(sum((
              select sum(d.spend_cents) from ${campaignDays} d
              where d.campaign_id = c.id and d.date >= starts::date and d.date < (starts + interval '1 month')::date
            )), 0)::float8 as spend
          -- Not called "month", which would mean the budget's own column in budgetIn.
          from generate_series(
            ${thisMonth}::timestamp - ${MONTHS - 1} * interval '1 month', ${thisMonth}::timestamp, interval '1 month'
          ) as starts
          left join ${campaigns} c on c.currency = ${currency} ${ofChosen}
          group by starts
          order by starts
        `),
      ]);
      return {
        currency,
        currencies,
        months: months.rows,
        campaigns: rows.rows.toSorted((a, b) => b.current.spend - a.current.spend || a.name.localeCompare(b.name)),
      };
    });

    app.post(
      "/marketplaces/:id/campaigns",
      { config: { access: "ads.manage" }, schema: { params: idParams, body: campaignCreate } },
      async (req, reply) => {
        const { budget, ...fields } = req.body;
        const created = await db.transaction(async (tx) => {
          const [marketplace] = await tx
            .select({ id: marketplaces.id })
            .from(marketplaces)
            .where(eq(marketplaces.id, req.params.id));
          if (!marketplace) throw notFound("Marketplace");
          const [row] = await tx
            .insert(campaigns)
            .values({ ...fields, marketplaceId: marketplace.id })
            .returning();
          await setBudget(tx, row!.id, budget);
          return row;
        });
        return reply.code(201).send(created);
      },
    );

    app.patch("/campaigns/:id", { config: { access: "ads.manage" }, schema: { params: idParams, body: campaignUpdate } }, (req) =>
      db.transaction(async (tx) => {
        const { budget, ...fields } = req.body;
        const [row] = await tx
          .update(campaigns)
          // Set even when only the budget changes, as an update can't be empty.
          .set({ ...fields, updatedAt: new Date() })
          .where(eq(campaigns.id, req.params.id))
          .returning();
        if (!row) throw notFound("Campaign");
        if (budget) await setBudget(tx, row.id, budget);
        return row;
      }),
    );

    app.delete("/campaigns/:id", { config: { access: "ads.manage" }, schema: { params: idParams } }, async (req, reply) => {
      const rows = await db.delete(campaigns).where(eq(campaigns.id, req.params.id)).returning();
      if (!rows.length) throw notFound("Campaign");
      return reply.code(204).send();
    });

    /** One day's results. All zero when none were entered. */
    app.get("/campaigns/:id/days/:date", { config: { access: "ads.view" }, schema: { params: campaignDay } }, async (req) => {
      const { id, date } = req.params;
      const [row] = await db
        .select()
        .from(campaignDays)
        .where(and(eq(campaignDays.campaignId, id), eq(campaignDays.date, date)));
      return row ?? { campaignId: id, date, spendCents: 0, salesCents: 0, clicks: 0, conversions: 0 };
    });

    /** Enters one day's results, replacing what was there. */
    app.put(
      "/campaigns/:id/days/:date",
      { config: { access: "ads.manage" }, schema: { params: campaignDay, body: campaignResults } },
      async (req) => {
        const { id, date } = req.params;
        const { rows } = await db.execute<{ future: boolean }>(
          sql`select ${date}::date > ${today} as future from ${campaigns} where id = ${id}`,
        );
        if (!rows.length) throw notFound("Campaign");
        if (rows[0]!.future) throw new HttpError(400, "Choose today or an earlier day.");
        const [row] = await db
          .insert(campaignDays)
          .values({ campaignId: id, date, ...req.body })
          .onConflictDoUpdate({ target: [campaignDays.campaignId, campaignDays.date], set: req.body })
          .returning();
        return row;
      },
    );
  };
