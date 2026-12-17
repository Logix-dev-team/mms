import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const productStatus = pgEnum("product_status", ["draft", "active", "archived"]);
export const movementReason = pgEnum("movement_reason", [
  "initial",
  "received",
  "sold",
  "returned",
  "damaged",
  "correction",
  // Units of a cancelled order going back into stock.
  "cancelled",
  // Units leaving one marketplace for another, or arriving there.
  "transferred",
]);
export const transferStatus = pgEnum("transfer_status", ["in_transit", "received", "cancelled"]);
export const orderStatus = pgEnum("order_status", ["new", "shipped", "delivered", "cancelled", "returned"]);

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

/** `name` is a value of the product's color option, or just describes a product that has none. */
export type ProductColor = { name: string; hex: string; image: string | null };

/** A business that uses the system. Everything below belongs to one, and is only seen by its members. */
export const workspaces = pgTable("workspaces", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  /** Upload path. Shown in place of our own logo. */
  logo: text(),
  /** What a new marketplace starts with. */
  currency: text().notNull().default("USD"),
  /** Two-letter code a new order starts with. Empty for none. */
  country: text().notNull().default(""),
  /** What a new SKU starts with. */
  lowStockAt: integer("low_stock_at").notNull().default(5),
  /** The ad sales wanted for each unit of currency spent, in hundredths: 300 is 3x. */
  targetRoas: integer("target_roas").notNull().default(300),
  /** Each workspace counts its own orders. */
  nextOrderNumber: integer("next_order_number").notNull().default(1001),
  createdAt,
  updatedAt,
});

export const marketplaces = pgTable(
  "marketplaces",
  {
    id: uuid().primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "restrict" }),
    name: text().notNull(),
    /** Which kind of marketplace it is: one of `channels` in schemas.ts. */
    channel: text().notNull().default("other"),
    description: text().notNull().default(""),
    /** The currency its new prices start with. Each variant has its own. */
    currency: text().notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("marketplaces_name_unique").on(t.workspaceId, sql`lower(${t.name})`)],
);

/** A marketplace's link to the seller's account there. Orders come in through it. */
export const connections = pgTable("connections", {
  marketplaceId: uuid("marketplace_id")
    .primaryKey()
    .references(() => marketplaces.id, { onDelete: "cascade" }),
  /** Amazon's id of the store, such as Amazon.ae. */
  store: text().notNull(),
  /** The seller's keys, locked by secrets.ts. */
  secret: text().notNull(),
  /** Orders placed before this are left out, as the stock counted here already reflects them. */
  importFrom: timestamp("import_from", { withTimezone: true }).notNull(),
  /** Every change up to here has been brought in. */
  syncedUntil: timestamp("synced_until", { withTimezone: true }).notNull(),
  /** Set while it is being checked. */
  syncingSince: timestamp("syncing_since", { withTimezone: true }),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  /** What went wrong the last time. Empty when nothing did. */
  error: text().notNull().default(""),
  createdAt,
});

/** Orders that couldn't be brought in, and why. Each is tried again until it can. */
export const importProblems = pgTable(
  "import_problems",
  {
    marketplaceId: uuid("marketplace_id")
      .notNull()
      .references(() => marketplaces.id, { onDelete: "cascade" }),
    /** The marketplace's own order number. */
    reference: text().notNull(),
    message: text().notNull(),
    triedAt: timestamp("tried_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt,
  },
  (t) => [primaryKey({ columns: [t.marketplaceId, t.reference] })],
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

export const orders = pgTable(
  "orders",
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Our own short number, for people to refer to. Counted per workspace, by `nextOrderNumber`. */
    number: integer().notNull(),
    marketplaceId: uuid("marketplace_id")
      .notNull()
      .references(() => marketplaces.id, { onDelete: "restrict" }),
    /** The marketplace's own order number. Empty when there is none. */
    reference: text().notNull().default(""),
    status: orderStatus().notNull().default("new"),
    customerName: text("customer_name").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    /** Two-letter code, such as AE. Empty when not known. */
    country: text().notNull().default(""),
    city: text().notNull().default(""),
    address: text().notNull().default(""),
    trackingNumber: text("tracking_number").notNull().default(""),
    note: text().notNull().default(""),
    /** Applies to every item. */
    currency: text().notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex("orders_number_unique").on(t.marketplaceId, t.number),
    uniqueIndex("orders_reference_unique")
      .on(t.marketplaceId, sql`lower(${t.reference})`)
      .where(sql`${t.reference} <> ''`),
    index("orders_created_idx").on(t.createdAt),
  ],
);

/** Keeps its own copy of the name, SKU and price, so an order still reads the same after a product is edited or deleted. */
export const orderItems = pgTable(
  "order_items",
  {
    id: uuid().primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    position: integer().generatedAlwaysAsIdentity(),
    /** Null once the variant has been deleted. */
    variantId: uuid("variant_id").references(() => variants.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(),
    sku: text().notNull(),
    /** Which variant it was, such as "Small / Navy". Empty for a single-variant product. */
    variantName: text("variant_name").notNull().default(""),
    quantity: integer().notNull(),
    priceCents: integer("price_cents").notNull(),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    index("order_items_variant_idx").on(t.variantId),
    check("order_items_quantity_positive", sql`${t.quantity} > 0`),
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
    /** What one unit cost at the time, if that was known. Set for sales only. */
    costCents: integer("cost_cents"),
    currency: text(),
    /** The order that caused it, if any. */
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [
    index("stock_movements_variant_idx").on(t.variantId, t.createdAt),
    index("stock_movements_created_idx").on(t.createdAt),
    index("stock_movements_order_idx").on(t.orderId),
  ],
);

/** Units moving between two marketplaces that share a SKU. Until received, they are in neither one's stock. */
export const transfers = pgTable(
  "transfers",
  {
    id: uuid().primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "restrict" }),
    status: transferStatus().notNull().default("in_transit"),
    /** Null once the variant has been deleted. The names below are copies, so the transfer still reads the same. */
    fromVariantId: uuid("from_variant_id").references(() => variants.id, { onDelete: "set null" }),
    toVariantId: uuid("to_variant_id").references(() => variants.id, { onDelete: "set null" }),
    sku: text().notNull(),
    fromName: text("from_name").notNull(),
    toName: text("to_name").notNull(),
    quantity: integer().notNull(),
    createdAt,
    /** When it was received or cancelled. */
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("transfers_created_idx").on(t.workspaceId, t.createdAt),
    check("transfers_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

export const campaignStatus = pgEnum("campaign_status", ["active", "paused"]);

/** An ad campaign in one marketplace. Its figures are typed in, as no ad account is connected. */
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid().primaryKey().defaultRandom(),
    marketplaceId: uuid("marketplace_id")
      .notNull()
      .references(() => marketplaces.id, { onDelete: "restrict" }),
    name: text().notNull(),
    status: campaignStatus().notNull().default("active"),
    /** Applies to its budgets and results, so it can't change later. */
    currency: text().notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("campaigns_name_unique").on(t.marketplaceId, sql`lower(${t.name})`)],
);

/** A campaign's monthly budget from `month` on, until a later row takes over. Past months keep theirs. */
export const campaignBudgets = pgTable(
  "campaign_budgets",
  {
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    /** The first day of the month. */
    month: date().notNull(),
    cents: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.campaignId, t.month] })],
);

/** What a campaign did on one day. */
export const campaignDays = pgTable(
  "campaign_days",
  {
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    date: date().notNull(),
    spendCents: integer("spend_cents").notNull(),
    /** Sales the ads brought in, as the marketplace reports them. */
    salesCents: integer("sales_cents").notNull(),
    clicks: integer().notNull(),
    conversions: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.campaignId, t.date] }), index("campaign_days_date_idx").on(t.date)],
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

/** What its holders may do in one workspace. Each workspace has its own roles. */
export const roles = pgTable(
  "roles",
  {
    id: uuid().primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text().notNull(),
    /** Keys from permissions.ts. Not used for the owner, who may do everything. */
    permissions: text().array().notNull().default([]),
    isOwner: boolean("is_owner").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex("roles_name_unique").on(t.workspaceId, sql`lower(${t.name})`),
    uniqueIndex("roles_one_owner").on(t.workspaceId).where(sql`${t.isOwner}`),
  ],
);

export const members = pgTable(
  "members",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    createdAt,
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), index("members_user_idx").on(t.userId)],
);

/** Someone asked to join. Gone once accepted. */
export const invites = pgTable(
  "invites",
  {
    id: uuid().primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /** Always lower case. */
    email: text().notNull(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    /** SHA-256 of the token in the link. */
    tokenHash: text("token_hash").notNull().unique("invites_token_unique"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
  },
  (t) => [uniqueIndex("invites_email_unique").on(t.workspaceId, t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie's token, so a leaked database can't be used to sign in. */
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** The workspace being looked at, for someone in several. */
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);
