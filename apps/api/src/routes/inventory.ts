import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { inScope, scopeOf, workspaceOf, type Scope } from "../access.ts";
import { literal, lockRow, sql, type Db } from "../db/index.ts";
import { conflict, HttpError, notFound } from "../errors.ts";
import { Prisma } from "../generated/prisma/client.ts";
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
    array_agg(v.id::text) as ids,
    min(lower(p.name)) as name,
    min(v.position) as position
  from variants v
  join products p on p.id = v.product_id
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
      const conditions = [sql`true`];
      if (stock) conditions.push(sql`s.level = ${stock}`);
      if (q) {
        const pattern = `%${literal(q)}%`;
        conditions.push(sql`s.key in (
          select lower(v.sku)
          from variants v
          join products p on p.id = v.product_id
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
      const where = Prisma.join(conditions, " and ");
      const [counted, found] = await Promise.all([
        db.$queryRaw<{ n: number }[]>`select count(*)::int as n from ${skus} s where ${where}`,
        db.$queryRaw<{ key: string; level: "ok" | "low" | "out"; ids: string[] }[]>`
          select s.key, s.level, s.ids from ${skus} s where ${where}
          order by s.name, s.position
          limit ${pageSize} offset ${(page - 1) * pageSize}
        `,
      ]);
      const variants = await db.variant.findMany({
        where: { id: { in: found.flatMap((s) => s.ids) } },
        include: { product: true },
        orderBy: { position: "asc" },
      });
      return {
        total: counted[0]!.n,
        page,
        pageSize,
        items: found.map(({ key, level, ids }) => {
          const listings = variants
            .filter((v) => ids.includes(v.id))
            .map(({ product, ...variant }) => ({ variant, product }));
          return { key, level, units: listings.reduce((n, l) => n + l.variant.stock, 0), listings };
        }),
      };
    });

    /** Units in each marketplace and on the way between them, now and when the last `days` days began. */
    app.get("/inventory/summary", { config: { access: "products.view" }, schema: { querystring: periodQuery } }, async (req) => {
      const start = daysAgo(req.query.days - 1);
      const workspaceId = workspaceOf(req).id;
      const [places, levels, moving, onTheWay] = await Promise.all([
        db.$queryRaw<{ id: string; name: string; channel: string; units: number; before: number }[]>`
          select
            m.id, m.name, m.channel,
            coalesce(sum(v.stock), 0)::float8 as units,
            coalesce(sum(v.stock - coalesce(c.delta, 0)), 0)::float8 as before
          from marketplaces m
          left join products p on p.marketplace_id = m.id and p.status <> 'archived'
          left join variants v on v.product_id = p.id
          left join (
            select variant_id, sum(delta) as delta
            from stock_movements
            where created_at >= ${start}
            group by variant_id
          ) c on c.variant_id = v.id
          where m.workspace_id = ${workspaceId}
          group by m.id
          -- Warehouses come last, after the places that sell.
          order by m.channel = 'warehouse', m.created_at
        `,
        db.$queryRaw<{ level: "ok" | "low" | "out"; n: number }[]>`
          select s.level, count(*)::int as n from ${skusIn({ workspaceId })} s group by s.level
        `,
        db.$queryRaw<{ units: number; before: number }[]>`
          select
            coalesce(sum(quantity) filter (where status = 'in_transit'), 0)::float8 as units,
            coalesce(
              sum(quantity) filter (where created_at < ${start} and (finished_at is null or finished_at >= ${start})), 0
            )::float8 as before
          from transfers where workspace_id = ${workspaceId}
        `,
        db.transfer.findMany({
          where: { workspaceId, status: "in_transit" },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ]);
      const count = (level: string) => levels.find((l) => l.level === level)?.n ?? 0;
      return {
        places,
        inTransit: { ...moving[0]!, transfers: onTheWay },
        skus: { ok: count("ok"), low: count("low"), out: count("out") },
      };
    });

    /** Sends units of a SKU from one marketplace to another. They leave the first one's stock straight away. */
    app.post("/transfers", { config: { access: "stock.manage" }, schema: { body: transferCreate } }, async (req, reply) => {
      const { fromVariantId, toVariantId, quantity } = req.body;
      const workspaceId = workspaceOf(req).id;
      const created = await db.$transaction(async (tx) => {
        const load = async (id: string) => {
          const row = await tx.variant.findUnique({
            where: { id, marketplace: { workspaceId } },
            select: { sku: true, marketplaceId: true, marketplace: { select: { name: true } } },
          });
          if (!row) throw notFound("Variant");
          return { ...row, name: row.marketplace.name };
        };
        const from = await load(fromVariantId);
        const to = await load(toVariantId);
        if (from.marketplaceId === to.marketplaceId) throw new HttpError(400, "Choose two different places.");
        if (from.sku.toLowerCase() !== to.sku.toLowerCase()) {
          throw new HttpError(400, "Stock can only move between places that use the same SKU.");
        }
        await changeStock(tx, fromVariantId, { delta: -quantity, reason: "transferred", note: `To ${to.name}` });
        return tx.transfer.create({
          data: { workspaceId, fromVariantId, toVariantId, quantity, sku: from.sku, fromName: from.name, toName: to.name },
        });
      });
      return reply.code(201).send(created);
    });

    /** Receives a transfer where it was going, or cancels it and puts the units back where they came from. */
    app.post("/transfers/:id/status", { config: { access: "stock.manage" }, schema: { params: idParams, body: transferStatusChange } }, (req) =>
      db.$transaction(async (tx) => {
        const { status } = req.body;
        // Locked so that receiving twice at once can't add the units twice.
        await lockRow(tx, "transfers", req.params.id);
        const transfer = await tx.transfer.findUnique({ where: { id: req.params.id } });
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
        return tx.transfer.update({ where: { id: transfer.id }, data: { status, finishedAt: new Date() } });
      }),
    );
  };
