import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { can, workspaceOf } from "../access.ts";
import { sql, type Db, type Sql } from "../db/index.ts";
import { conflict, notFound } from "../errors.ts";
import { idParams, marketplaceCreate, marketplaceUpdate } from "../schemas.ts";

type WithTotals = {
  id: string;
  name: string;
  channel: string;
  description: string;
  currency: string;
  createdAt: Date;
  productCount: number;
  variantCount: number;
  units: number;
  values: { currency: string; cents: number }[];
  lowCount: number;
  outCount: number;
};

/** Marketplaces with their stock totals. Archived products don't count. */
const withTotals = (db: Db, where: Sql) => db.$queryRaw<WithTotals[]>`
  select
    m.id, m.name, m.channel, m.description, m.currency,
    m.created_at as "createdAt",
    count(distinct p.id)::int as "productCount",
    count(v.id)::int as "variantCount",
    coalesce(sum(v.stock), 0)::float8 as units,
    -- One total per currency, since amounts in different currencies can't be added up.
    (
      select coalesce(json_agg(t order by t.currency), '[]')
      from (
        select v.currency, sum(v.stock::bigint * v.price_cents) as cents
        from variants v
        join products p on p.id = v.product_id
        where p.marketplace_id = m.id and p.status <> 'archived'
        group by v.currency
      ) t
    ) as values,
    (count(*) filter (where v.stock > 0 and v.stock <= v.low_stock_at))::int as "lowCount",
    (count(*) filter (where v.stock = 0))::int as "outCount"
  from marketplaces m
  left join products p on p.marketplace_id = m.id and p.status <> 'archived'
  left join variants v on v.product_id = p.id
  where ${where}
  group by m.id
  order by m.created_at desc
`;

export const marketplaceRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    app.get("/marketplaces", { config: { access: "member" } }, async (req) => {
      const rows = await withTotals(db, sql`m.workspace_id = ${workspaceOf(req).id}`);
      // Every form and filter needs the names, but the stock is for those who may see it.
      return can(req, "products.view")
        ? rows
        : rows.map((m) => ({ ...m, productCount: 0, variantCount: 0, units: 0, values: [], lowCount: 0, outCount: 0 }));
    });

    app.get("/marketplaces/:id", { config: { access: "products.view" }, schema: { params: idParams } }, async (req) => {
      const [row] = await withTotals(db, sql`m.id = ${req.params.id}`);
      if (!row) throw notFound("Marketplace");
      return row;
    });

    app.post("/marketplaces", { config: { access: "marketplaces.manage" }, schema: { body: marketplaceCreate } }, async (req, reply) => {
      const row = await db.marketplace.create({ data: { ...req.body, workspaceId: workspaceOf(req).id } });
      return reply.code(201).send(row);
    });

    app.patch("/marketplaces/:id", { config: { access: "marketplaces.manage" }, schema: { params: idParams, body: marketplaceUpdate } }, async (req) => {
      if (req.body.channel) {
        const connected = await db.connection.findUnique({
          where: { marketplaceId: req.params.id },
          select: { marketplace: { select: { channel: true } } },
        });
        if (connected && connected.marketplace.channel !== req.body.channel) {
          throw conflict("This marketplace is connected to its store. Disconnect it in Settings, Integrations first.");
        }
      }
      const [row] = await db.marketplace.updateManyAndReturn({ where: { id: req.params.id }, data: req.body });
      if (!row) throw notFound("Marketplace");
      return row;
    });

    app.delete("/marketplaces/:id", { config: { access: "marketplaces.manage" }, schema: { params: idParams } }, async (req, reply) => {
      const { count } = await db.marketplace.deleteMany({ where: { id: req.params.id } });
      if (!count) throw notFound("Marketplace");
      return reply.code(204).send();
    });
  };
