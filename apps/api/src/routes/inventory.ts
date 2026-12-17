import { and, asc, desc, eq, getTableColumns, ne, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf, workspaceOf, type Scope } from "../access.ts";
import type { Db } from "../db/index.ts";
import { marketplaces, products, stockMovements, transfers, variants } from "../db/schema.ts";
import { conflict, HttpError, notFound } from "../errors.ts";
import { daysAgo } from "../reports.ts";
import { idParams, inventoryQuery, periodQuery, transferCreate, transferStatusChange } from "../schemas.ts";
import { changeStock } from "../stock.ts";

/**
 * One row per SKU, ignoring case, with its stock added up over every marketplace. It is low when that
 * total is at or below the highest low stock level any of them has. Archived products don't count.
 */
const skusIn = (scope: Scope) => sql`(
  select
    lower(v.sku) as key,
    case
      when sum(v.stock) = 0 then 'out'
      when sum(v.stock) <= max(v.low_stock_at) then 'low'
      else 'ok'
    end as level,
    min(lower(p.name)) as name,
    min(v.position) as position
  from ${variants} v
  join ${products} p on p.id = v.product_id
  where p.status <> 'archived' and ${inScope(sql`v.marketplace_id`, scope)}
  group by lower(v.sku)
)`;

export const inventoryRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /** A page of SKUs, each with where it is kept. */
    app.get("/inventory", { config: { access: "products.view" }, schema: { querystring: inventoryQuery } }, async (req) => {
      const { q, stock, page, pageSize } = req.query;
      const scope = scopeOf(req);
      const skus = skusIn(scope);
      const conditions: SQL[] = [sql`true`];
      if (stock) conditions.push(sql`s.level = ${stock}`);
      if (q) {
        const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
        conditions.push(sql`s.key in (
          select lower(v.sku)
          from ${variants} v
          join ${products} p on p.id = v.product_id
          where p.status <> 'archived' and ${inScope(sql`v.marketplace_id`, scope)} and (
            v.sku ilike ${pattern}
            or v.barcode ilike ${pattern}
            or p.name ilike ${pattern}
            or exists (select 1 from jsonb_each_text(v.options) o where o.value ilike ${pattern})
            or exists (
              select 1 from jsonb_array_elements(p.colors) c
              where p.color_option is null and c ->> 'name' ilike ${pattern}
            )
          )
        )`);
      }
      const where = sql.join(conditions, sql` and `);
      const [counted, found] = await Promise.all([
        db.execute<{ n: number }>(sql`select count(*)::int as n from ${skus} s where ${where}`),
        db.execute<{ key: string; level: "ok" | "low" | "out" }>(sql`
          select s.key, s.level from ${skus} s where ${where}
          order by s.name, s.position
          limit ${pageSize} offset ${(page - 1) * pageSize}
        `),
      ]);
      const keys = found.rows.map((r) => r.key);
      const listings = keys.length
        ? await db
            .select({ variant: getTableColumns(variants), product: getTableColumns(products) })
            .from(variants)
            .innerJoin(products, eq(products.id, variants.productId))
            .where(
              and(
                inScope(variants.marketplaceId, scope),
                ne(products.status, "archived"),
                sql`lower(${variants.sku}) in (${sql.join(
                  keys.map((k) => sql`${k}`),
                  sql`, `,
                )})`,
              ),
            )
            .orderBy(asc(variants.position))
        : [];
      const byKey = Map.groupBy(listings, (l) => l.variant.sku.toLowerCase());
      return {
        total: counted.rows[0]!.n,
        page,
        pageSize,
        items: found.rows.map(({ key, level }) => {
          const own = byKey.get(key.toLowerCase()) ?? [];
          return { key, level, units: own.reduce((n, l) => n + l.variant.stock, 0), listings: own };
        }),
      };
    });

    /** Units in each marketplace and on the way between them, now and when the last `days` days began. */
    app.get("/inventory/summary", { config: { access: "products.view" }, schema: { querystring: periodQuery } }, async (req) => {
      const start = daysAgo(req.query.days - 1);
      const workspaceId = workspaceOf(req).id;
      const [places, levels, moving, onTheWay] = await Promise.all([
        db.execute<{ id: string; name: string; channel: string; units: number; before: number }>(sql`
          select
            m.id, m.name, m.channel,
            coalesce(sum(v.stock), 0)::float8 as units,
            coalesce(sum(v.stock - coalesce(c.delta, 0)), 0)::float8 as before
          from ${marketplaces} m
          left join ${products} p on p.marketplace_id = m.id and p.status <> 'archived'
          left join ${variants} v on v.product_id = p.id
          left join (
            select variant_id, sum(delta) as delta
            from ${stockMovements}
            where created_at >= ${start}
            group by variant_id
          ) c on c.variant_id = v.id
          where m.workspace_id = ${workspaceId}
          group by m.id
          -- Warehouses come last, after the places that sell.
          order by m.channel = 'warehouse', m.created_at
        `),
        db.execute<{ level: "ok" | "low" | "out"; n: number }>(
          sql`select s.level, count(*)::int as n from ${skusIn({ workspaceId })} s group by s.level`,
        ),
        db.execute<{ units: number; before: number }>(sql`
          select
            coalesce(sum(quantity) filter (where status = 'in_transit'), 0)::float8 as units,
            coalesce(
              sum(quantity) filter (where created_at < ${start} and (finished_at is null or finished_at >= ${start})), 0
            )::float8 as before
          from ${transfers} where workspace_id = ${workspaceId}
        `),
        db
          .select()
          .from(transfers)
          .where(and(eq(transfers.workspaceId, workspaceId), eq(transfers.status, "in_transit")))
          .orderBy(desc(transfers.createdAt))
          .limit(50),
      ]);
      const count = (level: string) => levels.rows.find((l) => l.level === level)?.n ?? 0;
      return {
        places: places.rows,
        inTransit: { ...moving.rows[0]!, transfers: onTheWay },
        skus: { ok: count("ok"), low: count("low"), out: count("out") },
      };
    });

    /** Sends units of a SKU from one marketplace to another. They leave the first one's stock straight away. */
    app.post("/transfers", { config: { access: "stock.manage" }, schema: { body: transferCreate } }, async (req, reply) => {
      const { fromVariantId, toVariantId, quantity } = req.body;
      const workspaceId = workspaceOf(req).id;
      const created = await db.transaction(async (tx) => {
        const load = async (id: string) => {
          const [row] = await tx
            .select({ sku: variants.sku, marketplaceId: variants.marketplaceId, name: marketplaces.name })
            .from(variants)
            .innerJoin(marketplaces, eq(marketplaces.id, variants.marketplaceId))
            .where(and(eq(variants.id, id), eq(marketplaces.workspaceId, workspaceId)));
          if (!row) throw notFound("Variant");
          return row;
        };
        const from = await load(fromVariantId);
        const to = await load(toVariantId);
        if (from.marketplaceId === to.marketplaceId) throw new HttpError(400, "Choose two different places.");
        if (from.sku.toLowerCase() !== to.sku.toLowerCase()) {
          throw new HttpError(400, "Stock can only move between places that use the same SKU.");
        }
        await changeStock(tx, fromVariantId, { delta: -quantity, reason: "transferred", note: `To ${to.name}` });
        const [row] = await tx
          .insert(transfers)
          .values({ workspaceId, fromVariantId, toVariantId, quantity, sku: from.sku, fromName: from.name, toName: to.name })
          .returning();
        return row;
      });
      return reply.code(201).send(created);
    });

    /** Receives a transfer where it was going, or cancels it and puts the units back where they came from. */
    app.post("/transfers/:id/status", { config: { access: "stock.manage" }, schema: { params: idParams, body: transferStatusChange } }, (req) =>
      db.transaction(async (tx) => {
        const { status } = req.body;
        // Locked so that receiving twice at once can't add the units twice.
        const [transfer] = await tx.select().from(transfers).where(eq(transfers.id, req.params.id)).for("update");
        if (!transfer) throw notFound("Transfer");
        if (transfer.status !== "in_transit") throw conflict(`This transfer was already ${transfer.status}.`);
        const { fromVariantId, toVariantId, fromName, toName, quantity, sku } = transfer;
        if (status === "received") {
          if (!toVariantId) throw conflict(`${sku} no longer exists in ${toName}. Cancel the transfer instead.`);
          await changeStock(tx, toVariantId, { delta: quantity, reason: "transferred", note: `From ${fromName}` });
        } else if (fromVariantId) {
          // A deleted variant has no stock to go back to.
          const note = `Not sent to ${toName}`;
          await changeStock(tx, fromVariantId, { delta: quantity, reason: "transferred", note });
        }
        const [row] = await tx
          .update(transfers)
          .set({ status, finishedAt: new Date() })
          .where(eq(transfers.id, transfer.id))
          .returning();
        return row;
      }),
    );
  };
