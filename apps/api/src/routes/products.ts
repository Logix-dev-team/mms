import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { can, inScope, scopeOf } from "../access.ts";
import { colorsOf, literal, lockRow, sql, type Db } from "../db/index.ts";
import { conflict, notFound } from "../errors.ts";
import { Prisma } from "../generated/prisma/client.ts";
import {
  idParams,
  movementQuery,
  periodQuery,
  productCreate,
  productQuery,
  productUpdate,
  stockAdjustment,
  variantAdd,
  variantUpdate,
} from "../schemas.ts";
import { dailyStock, salesBy, withRevenueFor } from "../reports.ts";
import { adjustStock, insertVariants } from "../stock.ts";

/** Leaves a unit cost out of what is saved when the user can't see costs, so they can't clear one unknowingly. */
function ownCost<T extends { costCents?: number | null }>(req: FastifyRequest, { costCents, ...fields }: T) {
  return can(req, "sales.view") ? { ...fields, costCents } : fields;
}

export const productRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    /** Products in every marketplace, or in the one given. */
    app.get("/products", { config: { access: "products.view" }, schema: { querystring: productQuery } }, async (req) => {
      const { marketplace, q, status, stock, color, size, page, pageSize } = req.query;
      // One condition, so that "red" and "out of stock" have to be true of the same variant `v` of product `p`.
      const wanted = [
        ...(stock === "out" ? [sql`v.stock = 0`] : []),
        ...(stock === "low" ? [sql`v.stock > 0 and v.stock <= v.low_stock_at`] : []),
        ...(stock === "ok" ? [sql`v.stock > v.low_stock_at`] : []),
        ...(color
          ? [sql`lower(${color}) in (
              select lower(v.options ->> p.color_option)
              union all
              select lower(c ->> 'name') from jsonb_array_elements(p.colors) c where p.color_option is null
            )`]
          : []),
        ...(size
          ? [sql`exists (
              select 1 from jsonb_each_text(v.options) o
              where lower(o.key) in ('size', 'sizes') and lower(o.value) = lower(${size})
            )`]
          : []),
      ];
      const variantFilter = wanted.length ? Prisma.join(wanted, " and ") : undefined;
      const conditions = [
        inScope(sql`p.marketplace_id`, scopeOf(req, marketplace ? [marketplace] : undefined)),
        status ? sql`p.status = ${status}::product_status` : sql`p.status <> 'archived'`,
      ];
      if (q) {
        const pattern = `%${literal(q)}%`;
        conditions.push(sql`(
          p.name ilike ${pattern} or p.brand ilike ${pattern} or p.category ilike ${pattern}
          or exists (
            select 1 from variants v
            where v.product_id = p.id and (
              v.sku ilike ${pattern}
              or v.barcode ilike ${pattern}
              or exists (select 1 from jsonb_each_text(v.options) o where o.value ilike ${pattern})
            )
          )
        )`);
      }
      if (variantFilter) {
        conditions.push(sql`exists (select 1 from variants v where v.product_id = p.id and ${variantFilter})`);
      }
      const where = Prisma.join(conditions, " and ");

      const [counted, listed] = await Promise.all([
        db.$queryRaw<{ n: number }[]>`select count(*)::int as n from products p where ${where}`,
        db.$queryRaw<{ id: string }[]>`
          select p.id from products p where ${where}
          order by p.created_at desc, p.id
          limit ${pageSize} offset ${(page - 1) * pageSize}
        `,
      ]);
      const ids = listed.map((p) => p.id);
      const [rows, matching] = await Promise.all([
        db.product.findMany({
          where: { id: { in: ids } },
          include: {
            marketplace: { select: { id: true, name: true, channel: true, currency: true } },
            variants: { orderBy: { position: "asc" } },
          },
        }),
        variantFilter && ids.length
          ? db.$queryRaw<{ id: string }[]>`
              select v.id from variants v join products p on p.id = v.product_id
              where p.id in (${Prisma.join(ids)}) and ${variantFilter}
            `
          : undefined,
      ]);
      const byId = new Map(rows.map((p) => [p.id, p]));
      const matches = matching && new Set(matching.map((v) => v.id));
      return {
        total: counted[0]!.n,
        page,
        pageSize,
        items: ids.flatMap((id) => {
          const product = byId.get(id);
          // Deleted a moment ago.
          if (!product) return [];
          /** Whether each variant is why its product is listed. Always true without a variant filter. */
          const variants = product.variants.map((v) => ({ ...v, matches: matches?.has(v.id) ?? true }));
          return [{ ...product, variants }];
        }),
      };
    });

    /** The colors and sizes in use, to filter GET /products by. */
    app.get("/products/filters", { config: { access: "products.view" } }, async (req) => {
      const scope = scopeOf(req);
      const rows = await db.$queryRaw<{ kind: "color" | "size"; value: string }[]>`
        select kind, min(value) as value
        from (
          select 'color' as kind, v.options ->> p.color_option as value, 0 as place
          from variants v join products p on p.id = v.product_id
          where ${inScope(sql`v.marketplace_id`, scope)}
          union all
          select 'color', c ->> 'name', 0
          from products p, jsonb_array_elements(p.colors) c
          where p.color_option is null and ${inScope(sql`p.marketplace_id`, scope)}
          union all
          select 'size', o.value, v.position
          from variants v, jsonb_each_text(v.options) o
          where lower(o.key) in ('size', 'sizes') and ${inScope(sql`v.marketplace_id`, scope)}
        ) found
        where value is not null
        group by kind, lower(value)
        -- Sizes keep the order they were entered in (S, M, L); colors go by name.
        order by min(place), 2
      `;
      const values = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.value);
      return { colors: values("color"), sizes: values("size") };
    });

    app.post(
      "/marketplaces/:id/products",
      { config: { access: "products.manage" }, schema: { params: idParams, body: productCreate } },
      async (req, reply) => {
        const { variants: variantInput, ...fields } = req.body;
        const created = await db.$transaction(async (tx) => {
          const product = await tx.product.create({ data: { ...fields, marketplaceId: req.params.id } });
          return { ...product, variants: await insertVariants(tx, product, variantInput.map((v) => ownCost(req, v))) };
        });
        return reply.code(201).send(created);
      },
    );

    app.get("/products/:id", { config: { access: "products.view" }, schema: { params: idParams } }, async (req) => {
      const product = await db.product.findUnique({
        where: { id: req.params.id },
        include: { variants: { orderBy: { position: "asc" } } },
      });
      if (!product) throw notFound("Product");
      return product;
    });

    app.patch("/products/:id", { config: { access: "products.manage" }, schema: { params: idParams, body: productUpdate } }, async (req) => {
      const [row] = await db.product.updateManyAndReturn({ where: { id: req.params.id }, data: req.body });
      if (!row) throw notFound("Product");
      return row;
    });

    app.delete("/products/:id", { config: { access: "products.manage" }, schema: { params: idParams } }, async (req, reply) => {
      const { count } = await db.product.deleteMany({ where: { id: req.params.id } });
      if (!count) throw notFound("Product");
      return reply.code(204).send();
    });

    /** Daily stock changes and sales of one product, with the units sold of each variant. */
    app.get(
      "/products/:id/performance",
      { config: { access: "products.view" }, schema: { params: idParams, querystring: periodQuery } },
      async (req) => {
        const { id } = req.params;
        const { days } = req.query;
        const scope = scopeOf(req);
        const rows = await db.variant.findMany({ where: { productId: id }, select: { id: true } });
        // Every product has at least one variant.
        if (!rows.length) throw notFound("Product");
        const [daily, ofProduct, ofVariant] = await Promise.all([
          dailyStock(db, scope, days, id),
          salesBy(db, scope, "product", days, id),
          salesBy(db, scope, "variant", days, id),
        ]);
        return {
          daily,
          current: withRevenueFor(req)(ofProduct(id, "current")),
          previous: withRevenueFor(req)(ofProduct(id, "previous")),
          sold: Object.fromEntries(rows.map((v) => [v.id, ofVariant(v.id, "current").units])),
        };
      },
    );

    app.get(
      "/products/:id/movements",
      { config: { access: "products.view" }, schema: { params: idParams, querystring: movementQuery } },
      async (req) => {
        const { page, pageSize } = req.query;
        const rows = await db.stockMovement.findMany({
          where: { variant: { productId: req.params.id } },
          select: {
            id: true,
            variantId: true,
            delta: true,
            stockAfter: true,
            reason: true,
            note: true,
            createdAt: true,
            variant: { select: { sku: true } },
          },
          orderBy: [{ createdAt: "desc" }, { variant: { sku: "asc" } }],
          take: pageSize,
          skip: (page - 1) * pageSize,
        });
        return rows.map(({ variant, ...movement }) => ({ ...movement, sku: variant.sku }));
      },
    );

    app.post("/products/:id/variants", { config: { access: "products.manage" }, schema: { params: idParams, body: variantAdd } }, async (req, reply) => {
      const created = await db.$transaction(async (tx) => {
        const { color, ...variant } = req.body;
        // Locked because `colors` is read, changed and written back.
        await lockRow(tx, "products", req.params.id);
        const product = await tx.product.findUnique({ where: { id: req.params.id } });
        if (!product) throw notFound("Product");
        const [row] = await insertVariants(tx, product, [ownCost(req, variant)]);
        const name = product.colorOption && variant.options?.[product.colorOption];
        if (color && name) {
          const others = colorsOf(product).filter((c) => c.name.toLowerCase() !== name.toLowerCase());
          await tx.product.update({ where: { id: product.id }, data: { colors: [...others, { name, ...color }] } });
        }
        return row;
      });
      return reply.code(201).send(created);
    });

    app.patch("/variants/:id", { config: { access: "products.manage" }, schema: { params: idParams, body: variantUpdate } }, async (req) => {
      const [row] = await db.variant.updateManyAndReturn({ where: { id: req.params.id }, data: ownCost(req, req.body) });
      if (!row) throw notFound("Variant");
      return row;
    });

    app.delete("/variants/:id", { config: { access: "products.manage" }, schema: { params: idParams } }, async (req, reply) => {
      await db.$transaction(async (tx) => {
        const variant = await tx.variant.findUnique({ where: { id: req.params.id } });
        if (!variant) throw notFound("Variant");
        // Lock the product so two simultaneous deletes can't remove its last two variants.
        await lockRow(tx, "products", variant.productId);
        if ((await tx.variant.count({ where: { productId: variant.productId } })) <= 1) {
          throw conflict("A product needs at least one variant. Delete the product instead.");
        }
        await tx.variant.deleteMany({ where: { id: variant.id } });
      });
      return reply.code(204).send();
    });

    app.post("/variants/:id/stock", { config: { access: "stock.manage" }, schema: { params: idParams, body: stockAdjustment } }, (req) =>
      adjustStock(db, req.params.id, req.body),
    );
  };
