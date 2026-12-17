import { z } from "zod";
import { complete, permissions } from "./permissions.ts";

/** Currencies with two decimal places, since money is stored in hundredths. */
export const currencies = ["USD", "EUR", "GBP", "INR", "AED", "AUD", "CAD", "SGD", "SAR", "EGP"] as const;
export const statuses = ["draft", "active", "archived"] as const;
export const adjustmentReasons = ["received", "sold", "returned", "damaged", "correction"] as const;

const MAX_INT = 2_147_483_647;
const MAX_QUANTITY = 1_000_000;

const name = z.string().trim().min(1, "Enter a name.").max(200);
const shortText = z.string().trim().max(200);
const longText = z.string().trim().max(5000);
const cents = z.number().int().min(0).max(MAX_INT);
const quantity = z.number().int().min(0).max(MAX_QUANTITY);
const optionText = z.string().trim().min(1, "Option names and values can't be empty.").max(60);

const uploadPath = /^\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp)$/;
const image = z
  .string()
  .max(2000)
  .refine(
    (s) => uploadPath.test(s) || z.url({ protocol: /^https?$/ }).safeParse(s).success,
    "An image must be an upload or a full web address.",
  );
const hex = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Enter a color like #1f3a6e.")
  .toLowerCase();
const color = z.object({ name: optionText, hex, image: image.nullable() });

const differ = (names: string[]) => new Set(names.map((n) => n.toLowerCase())).size === names.length;

const atLeastOneField = (body: object) => Object.keys(body).length > 0;
const nothingToUpdate = "Send at least one field to update.";

export const idParams = z.object({ id: z.uuid() });

/** Where a marketplace sells. The website has a logo for each. A warehouse only holds stock. */
export const channels = ["amazon", "noon", "shopify", "wordpress", "website", "warehouse", "other"] as const;

export const marketplaceCreate = z.object({
  name,
  channel: z.enum(channels).default("other"),
  description: longText.optional(),
  currency: z.enum(currencies),
});
export const marketplaceUpdate = z
  .strictObject({ name, channel: z.enum(channels), description: longText, currency: z.enum(currencies) })
  .partial()
  .refine(atLeastOneField, nothingToUpdate);

const variantFields = z.object({
  sku: z.string().trim().min(1, "Enter a SKU.").max(80),
  barcode: shortText,
  priceCents: cents,
  currency: z.enum(currencies),
  costCents: cents.nullable(),
  lowStockAt: quantity,
});

export const variantCreate = variantFields
  .partial({ currency: true, barcode: true, costCents: true, lowStockAt: true })
  .extend({
    options: z.record(optionText, optionText).optional(),
    /** Opening stock; recorded as an "initial" movement. */
    stock: quantity.optional(),
  });
export const variantAdd = variantCreate.extend({
  /** Sets how the new variant's color looks. Ignored when the product has no color option. */
  color: color.omit({ name: true }).optional(),
});
// Strict, so that sending `stock` is an error instead of being ignored.
export const variantUpdate = z.strictObject(variantFields.shape).partial().refine(atLeastOneField, nothingToUpdate);

const productFields = z.object({
  name,
  description: longText,
  brand: shortText,
  category: shortText,
  images: z.array(image).max(8, "A product can have up to 8 images."),
  colors: z
    .array(color)
    .max(200)
    .refine((colors) => differ(colors.map((c) => c.name)), "Color names must be different."),
  status: z.enum(statuses),
});

export const productCreate = productFields
  .partial({ description: true, brand: true, category: true, images: true, colors: true, status: true })
  .extend({
    optionNames: z
      .array(optionText)
      .max(3, "A product can have up to 3 options.")
      .refine(differ, "Option names must be different.")
      .optional(),
    colorOption: optionText.nullable().optional(),
    variants: z.array(variantCreate).min(1, "Add at least one variant.").max(200, "A product can have up to 200 variants."),
  })
  .refine(
    (p) => !p.colorOption || p.optionNames?.includes(p.colorOption),
    "The color option must be one of the options.",
  );
export const productUpdate = z.strictObject(productFields.shape).partial().refine(atLeastOneField, nothingToUpdate);

export const productQuery = z.object({
  marketplace: z.uuid().optional(),
  q: z.string().trim().max(200).optional(),
  /** Archived products are left out unless asked for. */
  status: z.enum(statuses).optional(),
  stock: z.enum(["ok", "low", "out"]).optional(),
  color: shortText.optional(),
  size: shortText.optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const stockAdjustment = z
  .object({
    delta: z
      .number()
      .int()
      .min(-MAX_QUANTITY)
      .max(MAX_QUANTITY)
      .refine((n) => n !== 0, "Enter a quantity other than 0."),
    reason: z.enum(adjustmentReasons),
    note: shortText.optional(),
  })
  .refine((a) => a.reason !== "sold" || a.delta < 0, "A sale must lower the stock.");

/** SKUs across every marketplace. */
export const inventoryQuery = z.object({
  q: z.string().trim().max(200).optional(),
  stock: z.enum(["ok", "low", "out"]).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export const transferCreate = z.object({
  fromVariantId: z.uuid(),
  toVariantId: z.uuid(),
  quantity: z.number().int().min(1, "Move at least 1 unit.").max(MAX_QUANTITY),
});
export const transferStatusChange = z.object({ status: z.enum(["received", "cancelled"]) });

export const movementQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export const orderStatuses = ["new", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof orderStatuses)[number];

const country = z.string().regex(/^([A-Z]{2})?$/, "Enter a country as its two-letter code, like AE.");
const orderFields = z.object({
  reference: shortText,
  customerName: shortText,
  customerPhone: shortText,
  country,
  city: shortText,
  address: z.string().trim().max(1000),
  trackingNumber: shortText,
  note: longText,
});
export const orderCreate = orderFields.partial().extend({
  items: z
    .array(
      z.object({
        variantId: z.uuid(),
        quantity: z.number().int().min(1, "Order at least 1 of each item.").max(MAX_QUANTITY),
        /** What one unit sold for. The variant's current price when left out. */
        priceCents: cents.optional(),
      }),
    )
    .min(1, "Add at least one item.")
    .max(100, "An order can have up to 100 items.")
    .refine(
      (items) => new Set(items.map((i) => i.variantId)).size === items.length,
      "List each SKU once, with its full quantity.",
    ),
});
// Strict, so that sending `items` or `status` is an error instead of being ignored.
export const orderUpdate = z.strictObject(orderFields.shape).partial().refine(atLeastOneField, nothingToUpdate);
export const orderStatusChange = z
  .strictObject({
    status: z.enum(orderStatuses),
    trackingNumber: shortText.optional(),
    /** For a return: whether the units can be sold again. */
    restock: z.boolean().optional(),
  })
  .refine((c) => c.status !== "returned" || c.restock !== undefined, "Say whether the items go back into stock.");

export const orderQuery = z.object({
  marketplace: z.uuid().optional(),
  q: z.string().trim().max(200).optional(),
  status: z.enum(orderStatuses).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/** For the dashboard and the marketplace performance page. */
export const periodQuery = z.object({
  days: z.coerce
    .number()
    .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
    .default(30),
});

/** For Sales & Revenue, PPC & Advertising and Reports & Growth, which show one currency at a time. */
export const channelQuery = periodQuery.extend({
  /** Ids separated by commas. Every marketplace when left out. */
  marketplaces: z
    .string()
    .transform((s) => s.split(",").filter(Boolean))
    .pipe(z.array(z.uuid()).max(200))
    .optional(),
  /** The one used most when left out. */
  currency: z.enum(currencies).optional(),
});

export const campaignStatuses = ["active", "paused"] as const;
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Enter a month like 2026-12.");
/** Applies from its month on, until a later one takes over. */
const budget = z.object({ month, cents });
export const campaignCreate = z.object({ name, currency: z.enum(currencies), budget });
export const campaignUpdate = z
  .strictObject({ name, status: z.enum(campaignStatuses), budget })
  .partial()
  .refine(atLeastOneField, nothingToUpdate);
export const campaignDay = z.object({ id: z.uuid(), date: z.iso.date("Enter a date like 2026-12-17.") });
export const campaignResults = z.object({
  spendCents: cents,
  salesCents: cents,
  clicks: z.number().int().min(0).max(MAX_INT),
  conversions: z.number().int().min(0).max(MAX_INT),
});

export const reportParams = z.object({ name: z.enum(["sales", "orders", "inventory", "advertising"]) });

export const workspaceCreate = z.object({ name });
export const workspaceUpdate = z
  .strictObject({
    name,
    logo: z.string().regex(uploadPath, "A logo must be an upload.").nullable(),
    currency: z.enum(currencies),
    country,
    lowStockAt: quantity,
    targetRoas: z
      .number()
      .int()
      .min(100, "Enter a target ROAS from 1 to 100.")
      .max(10_000, "Enter a target ROAS from 1 to 100."),
  })
  .partial()
  .refine(atLeastOneField, nothingToUpdate);

const email = z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address."));
export const newPassword = z
  .string()
  .min(10, "Use at least 10 characters for the password.")
  .max(200, "Use at most 200 characters for the password.");

/** `workspace` is the name of the business. */
export const signUp = z.object({ name, email, password: newPassword, workspace: name });

const permissionList = z.array(z.enum(permissions)).transform(complete);
export const roleCreate = z.object({ name, permissions: permissionList });
export const roleUpdate = z
  .strictObject({ name, permissions: permissionList })
  .partial()
  .refine(atLeastOneField, nothingToUpdate);
export const memberParams = z.object({ userId: z.uuid() });
export const memberUpdate = z.strictObject({ roleId: z.uuid() });
export const inviteCreate = z.object({ email, roleId: z.uuid() });
const token = z.string().min(20).max(100);
export const inviteToken = z.object({ token });
/** Someone with an account sends its password, unless they are signed in. Someone new also sends their name. */
export const inviteAccept = z.object({ token, name: name.optional(), password: z.string().max(200).optional() });
export const login = z.object({ email, password: z.string().max(200) });
export const profileUpdate = z
  .strictObject({ name, email, avatar: z.string().regex(uploadPath, "A photo must be an upload.").nullable() })
  .partial()
  .refine(atLeastOneField, nothingToUpdate);
export const passwordChange = z.object({ currentPassword: z.string().max(200), newPassword });

export type VariantCreate = z.infer<typeof variantCreate>;
