import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const productStatus = pgEnum("product_status", ["draft", "active", "archived"]);
export const movementReason = pgEnum("movement_reason", [
  "initial",
  "received",
  "sold",
  "returned",
  "damaged",
  "correction",
]);

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

/** `name` is a value of the product's color option, or just describes a product that has none. */
export type ProductColor = { name: string; hex: string; image: string | null };

export const marketplaces = pgTable(
  "marketplaces",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    /** Which kind of marketplace it is: one of `channels` in schemas.ts. */
    channel: text().notNull().default("other"),
    description: text().notNull().default(""),
    /** The currency its new prices start with. Each variant has its own. */
    currency: text().notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("marketplaces_name_unique").on(sql`lower(${t.name})`)],
);

export const products = pgTable(
  "products",
  {
    id: uuid().primaryKey().defaultRandom(),
    marketplaceId: uuid("marketplace_id")
      .notNull()
      .references(() => marketplaces.id, { onDelete: "restrict" }),
    name: text().notNull(),
    description: text().notNull().default(""),
    brand: text().notNull().default(""),
    category: text().notNull().default(""),
    status: productStatus().notNull().default("active"),
    /** What its variants differ by, in display order, e.g. ["Size", "Color"]. Empty for a single-variant product. */
    optionNames: text("option_names").array().notNull().default([]),
    /** Upload paths or web addresses. The first one is the main image. */
    images: text().array().notNull().default([]),
    /** Which of optionNames holds colors, if any. */
    colorOption: text("color_option"),
    /** Kept here, not per variant, so Small / Navy and Large / Navy always match. */
    colors: jsonb().$type<ProductColor[]>().notNull().default([]),
    createdAt,
    updatedAt,
  },
  (t) => [index("products_marketplace_idx").on(t.marketplaceId, t.createdAt)],
);

export const variants = pgTable(
  "variants",
  {
    id: uuid().primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    /** Copied from the product so the database can keep SKUs unique within a marketplace. */
    marketplaceId: uuid("marketplace_id")
      .notNull()
      .references(() => marketplaces.id, { onDelete: "restrict" }),
    /** Keeps variants in the order they were entered (S, M, L), which created_at can't: they share one insert. */
    position: integer().generatedAlwaysAsIdentity(),
    sku: text().notNull(),
    barcode: text().notNull().default(""),
    options: jsonb().$type<Record<string, string>>().notNull().default({}),
    /** Money is stored in minor units (cents, paise) to avoid rounding errors. */
    priceCents: integer("price_cents").notNull(),
    /** Applies to both price and cost. */
    currency: text().notNull(),
    costCents: integer("cost_cents"),
    /** Only change this together with a stock_movements row. */
    stock: integer().notNull().default(0),
    lowStockAt: integer("low_stock_at").notNull().default(5),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex("variants_sku_unique").on(t.marketplaceId, sql`lower(${t.sku})`),
    uniqueIndex("variants_options_unique").on(t.productId, t.options),
    check("variants_stock_not_negative", sql`${t.stock} >= 0`),
  ],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid().primaryKey().defaultRandom(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id, { onDelete: "cascade" }),
    delta: integer().notNull(),
    stockAfter: integer("stock_after").notNull(),
    reason: movementReason().notNull(),
    note: text().notNull().default(""),
    /** Selling price of one unit at the time. Set for sales only, so a later price change leaves past revenue alone. */
    priceCents: integer("price_cents"),
    currency: text(),
    createdAt,
  },
  (t) => [
    index("stock_movements_variant_idx").on(t.variantId, t.createdAt),
    index("stock_movements_created_idx").on(t.createdAt),
  ],
);

export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  /** Always lower case, so the unique index ignores case. */
  email: text().notNull().unique("users_email_unique"),
  passwordHash: text("password_hash").notNull(),
  /** Upload path of a profile photo. */
  avatar: text(),
  createdAt,
  updatedAt,
});

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie's token, so a leaked database can't be used to sign in. */
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);
