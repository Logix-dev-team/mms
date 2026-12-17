import { and, asc, desc, eq, exists, getTableColumns, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { can, inScope, scopeOf } from "../access.ts";
import type { Db } from "../db/index.ts";
import { marketplaces, products, stockMovements, variants } from "../db/schema.ts";
import { conflict, notFound } from "../errors.ts";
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
    const hasVariant = (condition: SQL | undefined) =>
      exists(
        db
          .select({ one: sql`1` })
          .from(variants)
          .where(and(eq(variants.productId, products.id), condition)),
      );

    /** Products in every marketplace, or in the one given. */
    app.get("/products", { config: { access: "products.view" }, schema: { querystring: productQuery } }, async (req) => {
      const { marketplace, q, status, stock, color, size, page, pageSize } = req.query;
      const pattern = q && `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      // One condition, so that "red" and "out of stock" have to be true of the same variant.
      const variantFilter = and(
        stock === "out" ? eq(variants.stock, 0) : undefined,
        stock === "low" ? sql`${variants.stock} > 0 and ${variants.stock} <= ${variants.lowStockAt}` : undefined,
        stock === "ok" ? sql`${variants.stock} > ${variants.lowStockAt}` : undefined,
        color
          ? sql`lower(${color}) in (
              select lower(${variants.options} ->> ${products.colorOption})
              union all
              select lower(c ->> 'name') from jsonb_array_elements(${products.colors}) c where ${products.colorOption} is null
            )`
          : undefined,
        size
          ? sql`exists (
              select 1 from jsonb_each_text(${variants.options}) o
              where lower(o.key) in ('size', 'sizes') and lower(o.value) = lower(${size})
            )`
          : undefined,
      );
      const where = and(
        inScope(products.marketplaceId, scopeOf(req, marketplace ? [marketplace] : undefined)),
        status ? eq(products.status, status) : ne(products.status, "archived"),
        pattern
          ? or(
              ilike(products.name, pattern),
              ilike(products.brand, pattern),
              ilike(products.category, pattern),
              hasVariant(
                or(
                  ilike(variants.sku, pattern),
                  ilike(variants.barcode, pattern),
                  sql`exists (select 1 from jsonb_each_text(${variants.options}) o where o.value ilike ${pattern})`,
                ),
              ),
            )
          : undefined,
        stock || color || size ? hasVariant(variantFilter) : undefined,
      );

      const [total, rows] = await Promise.all([
        db.$count(products, where),
        db
          .select({
            ...getTableColumns(products),
            marketplace: {
              id: marketplaces.id,
              name: marketplaces.name,
              channel: marketplaces.channel,
              currency: marketplaces.currency,
            },
          })
          .from(products)
          .innerJoin(marketplaces, eq(marketplaces.id, products.marketplaceId))
          .where(where)
          .orderBy(desc(products.createdAt), asc(products.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);
      const variantRows = rows.length
        ? await db
            .select({
              ...getTableColumns(variants),
              /** Whether this variant is why its product is listed. Always true without a variant filter. */
              matches: sql<boolean>`${variantFilter ?? sql`true`}`,
            })
            .from(variants)
            .innerJoin(products, eq(products.id, variants.productId))
            .where(
              inArray(
                variants.productId,
                rows.map((p) => p.id),
              ),
            )
            .orderBy(asc(variants.position))
        : [];
      const byProduct = Map.groupBy(variantRows, (v) => v.productId);
      return {
        total,
        page,
        pageSize,
        items: rows.map((p) => ({ ...p, variants: byProduct.get(p.id) ?? [] })),
      };
    });

    /** The colors and sizes in use, to filter GET /products by. */
    app.get("/products/filters", { config: { access: "products.view" } }, async (req) => {
      const scope = scopeOf(req);
      const { rows } = await db.execute<{ kind: "color" | "size"; value: string }>(sql`
        select kind, min(value) as value
        from (
          select 'color' as kind, v.options ->> p.color_option as value, 0 as place
          from ${variants} v join ${products} p on p.id = v.product_id
          where ${inScope(sql`v.marketplace_id`, scope)}
          union all
          select 'color', c ->> 'name', 0
          from ${products} p, jsonb_array_elements(p.colors) c
          where p.color_option is null and ${inScope(sql`p.marketplace_id`, scope)}
          union all
          select 'size', o.value, v.position
          from ${variants} v, jsonb_each_text(v.options) o
          where lower(o.key) in ('size', 'sizes') and ${inScope(sql`v.marketplace_id`, scope)}
        ) found
        where value is not null
        group by kind, lower(value)
        -- Sizes keep the order they were entered in (S, M, L); colors go by name.
        order by min(place), 2
      `);
      const values = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.value);
      return { colors: values("color"), sizes: values("size") };
    });

    app.post(
      "/marketplaces/:id/products",
      { config: { access: "products.manage" }, schema: { params: idParams, body: productCreate } },
      async (req, reply) => {
        const { variants: variantInput, ...fields } = req.body;
        const created = await db.transaction(async (tx) => {
          const [product] = await tx
            .insert(products)
            .values({ ...fields, marketplaceId: req.params.id })
            .returning();
          return { ...product!, variants: await insertVariants(tx, product!, variantInput.map((v) => ownCost(req, v))) };
        });
        return reply.code(201).send(created);
      },
    );

    app.get("/products/:id", { config: { access: "products.view" }, schema: { params: idParams } }, async (req) => {
      const [product] = await db.select().from(products).where(eq(products.id, req.params.id));
      if (!product) throw notFound("Product");
      const variantRows = await db
        .select()
        .from(variants)
        .where(eq(variants.productId, product.id))
        .orderBy(asc(variants.position));
      return { ...product, variants: variantRows };
    });

    app.patch("/products/:id", { config: { access: "products.manage" }, schema: { params: idParams, body: productUpdate } }, async (req) => {
      const [row] = await db.update(products).set(req.body).where(eq(products.id, req.params.id)).returning();
      if (!row) throw notFound("Product");
      return row;
    });

    app.delete("/products/:id", { config: { access: "products.manage" }, schema: { params: idParams } }, async (req, reply) => {
      const rows = await db.delete(products).where(eq(products.id, req.params.id)).returning();
      if (!rows.length) throw notFound("Product");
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
        const rows = await db.select({ id: variants.id }).from(variants).where(eq(variants.productId, id));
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

    app.get("/products/:id/movements", { config: { access: "products.view" }, schema: { params: idParams, querystring: movementQuery } }, (req) =>
      db
        .select({
          id: stockMovements.id,
          variantId: stockMovements.variantId,
          sku: variants.sku,
          delta: stockMovements.delta,
          stockAfter: stockMovements.stockAfter,
          reason: stockMovements.reason,
          note: stockMovements.note,
          createdAt: stockMovements.createdAt,
        })
        .from(stockMovements)
        .innerJoin(variants, eq(variants.id, stockMovements.variantId))
        .where(eq(variants.productId, req.params.id))
        .orderBy(desc(stockMovements.createdAt), asc(variants.sku))
        .limit(req.query.pageSize)
        .offset((req.query.page - 1) * req.query.pageSize),
    );

    app.post("/products/:id/variants", { config: { access: "products.manage" }, schema: { params: idParams, body: variantAdd } }, async (req, reply) => {
      const created = await db.transaction(async (tx) => {
        const { color, ...variant } = req.body;
        // Locked because `colors` is read, changed and written back.
        const [product] = await tx.select().from(products).where(eq(products.id, req.params.id)).for("update");
        if (!product) throw notFound("Product");
        const [row] = await insertVariants(tx, product, [ownCost(req, variant)]);
        const name = product.colorOption && variant.options?.[product.colorOption];
        if (color && name) {
          const others = product.colors.filter((c) => c.name.toLowerCase() !== name.toLowerCase());
          await tx
            .update(products)
            .set({ colors: [...others, { name, ...color }] })
            .where(eq(products.id, product.id));
        }
        return row;
      });
      return reply.code(201).send(created);
    });

    app.patch("/variants/:id", { config: { access: "products.manage" }, schema: { params: idParams, body: variantUpdate } }, async (req) => {
      const [row] = await db.update(variants).set({ ...ownCost(req, req.body), updatedAt: new Date() }).where(eq(variants.id, req.params.id)).returning();
      if (!row) throw notFound("Variant");
      return row;
    });

    app.delete("/variants/:id", { config: { access: "products.manage" }, schema: { params: idParams } }, async (req, reply) => {
      await db.transaction(async (tx) => {
        const [variant] = await tx.select().from(variants).where(eq(variants.id, req.params.id));
        if (!variant) throw notFound("Variant");
        // Lock the product so two simultaneous deletes can't remove its last two variants.
        await tx.select({ id: products.id }).from(products).where(eq(products.id, variant.productId)).for("update");
        if ((await tx.$count(variants, eq(variants.productId, variant.productId))) <= 1) {
          throw conflict("A product needs at least one variant. Delete the product instead.");
        }
        await tx.delete(variants).where(eq(variants.id, variant.id));
      });
      return reply.code(204).send();
    });

    app.post("/variants/:id/stock", { config: { access: "stock.manage" }, schema: { params: idParams, body: stockAdjustment } }, (req) =>
      adjustStock(db, req.params.id, req.body),
    );
  };
