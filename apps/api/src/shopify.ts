import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { StoreError } from "./errors.ts";
import { plainText } from "./plain-text.ts";
import { currencies } from "./schemas.ts";
import type { Read, Source, StoreOrder, StoreProduct } from "./sync.ts";

/** Supported until October 2027. After that Shopify answers with its oldest version that still is. */
const VERSION = "2026-10";
/** Shopify counts what a question could return, and refuses more than 1,000 points. These stay well below that. */
const ORDERS_PAGE = 50;
const PRODUCTS_PAGE = 20;
const ROWS = 100;
/** As many as a product can have here. */
const MAX_VARIANTS = 200;
/** What the app has to be allowed. */
const scopes = ["read_orders", "read_products", "read_inventory"];

export const shopifyKeys = z.object({
  clientId: z.string().trim().min(1, "Enter the client ID.").max(200),
  clientSecret: z.string().trim().min(1, "Enter the client secret.").max(200),
});
export type ShopifyKeys = z.infer<typeof shopifyKeys>;

/** The store's own address, also from a link to its admin. The keys are only ever sent to Shopify itself. */
export const shopifyAddress = z
  .string()
  .trim()
  .max(500)
  .transform((text, ctx) => {
    const name =
      text.match(/^(?:https?:\/\/)?admin\.shopify\.com\/store\/([a-z\d][a-z\d-]*)(?:[/?#]|$)/i)?.[1] ??
      text.match(/^(?:https?:\/\/)?([a-z\d][a-z\d-]*)(?:\.myshopify\.com(?:[/?#].*)?)?$/i)?.[1];
    if (!name) {
      ctx.addIssue({
        code: "custom",
        message: "Enter the address that ends in .myshopify.com. Shopify shows it under Settings, Domains.",
      });
      return z.NEVER;
    }
    return `${name.toLowerCase()}.myshopify.com`;
  });

const money = z.object({ shopMoney: z.object({ amount: z.coerce.number().min(-20_000_000).max(20_000_000), currencyCode: z.string() }) });
const text = z.string().nullish();
const address = z
  .object({ name: text, phone: text, company: text, address1: text, address2: text, city: text, province: text, zip: text, countryCodeV2: text })
  .nullish();
const pageInfo = z.object({ hasNextPage: z.boolean(), endCursor: text });
const listOf = <T extends z.ZodType>(node: T) => z.object({ nodes: z.array(node), pageInfo });
/** Rows of something, each checked on its own later, so that one odd row can't hold up the rest. */
const rows = listOf(z.unknown());
type Rows = z.infer<typeof rows>;

const ITEMS = `
  nodes {
    sku name quantity currentQuantity isGiftCard
    discountedUnitPriceAfterAllDiscountsSet { shopMoney { amount currencyCode } }
    taxLines { priceSet { shopMoney { amount currencyCode } } }
  }
  pageInfo { hasNextPage endCursor }`;
const ADDRESS = "{ name phone company address1 address2 city province zip countryCodeV2 }";
const ORDERS = `query Orders($query: String, $after: String) {
  orders(first: ${ORDERS_PAGE}, after: $after, query: $query, sortKey: UPDATED_AT) {
    nodes {
      id name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus taxesIncluded phone
      shippingAddress ${ADDRESS}
      billingAddress ${ADDRESS}
      fulfillments(first: 5) { status displayStatus trackingInfo(first: 3) { number } }
      lineItems(first: 10) { ${ITEMS} }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;
const MORE_ITEMS = `query Items($id: ID!, $after: String) {
  order(id: $id) { lineItems(first: ${ROWS}, after: $after) { ${ITEMS} } }
}`;

const VARIANTS = `
  nodes {
    sku price inventoryQuantity
    barcodes(first: 1) { nodes { value } }
    selectedOptions { name value }
    inventoryItem { tracked unitCost { amount } }
  }
  pageInfo { hasNextPage endCursor }`;
const PRODUCTS = `query Products($after: String) {
  shop { currencyCode }
  productsCount(query: "status:active,draft,unlisted", limit: null) { count }
  products(first: ${PRODUCTS_PAGE}, after: $after, query: "status:active,draft,unlisted") {
    nodes {
      id title descriptionHtml vendor productType status isGiftCard hasOnlyDefaultVariant hasVariantsThatRequiresComponents
      category { name }
      options { name }
      media(first: 8) { nodes { ... on MediaImage { image { url } } } }
      variants(first: 10) { ${VARIANTS} }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;
const MORE_VARIANTS = `query Variants($id: ID!, $after: String) {
  product(id: $id) { variants(first: ${ROWS}, after: $after) { ${VARIANTS} } }
}`;
const CHECK = "query Check { shop { name currencyCode } orders(first: 1) { nodes { id } } products(first: 1) { nodes { id } } }";
export const questions = { ORDERS, MORE_ITEMS, PRODUCTS, MORE_VARIANTS, CHECK };

const shopifyOrder = z.object({
  createdAt: z.coerce.date(),
  cancelledAt: text,
  displayFinancialStatus: text,
  displayFulfillmentStatus: z.string(),
  taxesIncluded: z.boolean(),
  phone: text,
  shippingAddress: address,
  billingAddress: address,
  fulfillments: z.array(z.object({ status: z.string(), displayStatus: text, trackingInfo: z.array(z.object({ number: text })) })),
  lineItems: z.object({
    nodes: z.array(
      z.object({
        sku: text,
        name: z.string(),
        quantity: z.number().int(),
        currentQuantity: z.number().int(),
        isGiftCard: z.boolean(),
        discountedUnitPriceAfterAllDiscountsSet: money,
        taxLines: z.array(z.object({ priceSet: money })),
      }),
    ),
  }),
});
type ShopifyOrder = z.infer<typeof shopifyOrder>;

/** Without the ones that were called off. */
const parcelsOf = (order: ShopifyOrder) => order.fulfillments.filter((f) => f.status === "SUCCESS");

/** Orders still to be paid count too, as that is what cash on delivery looks like in Shopify. */
function statusOf(order: ShopifyOrder): StoreOrder["status"] {
  const { cancelledAt, displayFinancialStatus: paid, displayFulfillmentStatus: sent, lineItems } = order;
  if (cancelledAt) return "cancelled";
  if (sent === "FULFILLED") {
    const parcels = parcelsOf(order);
    const arrived = parcels.length > 0 && parcels.every((f) => f.displayStatus === "DELIVERED" || f.displayStatus === "PICKED_UP");
    return arrived ? "delivered" : "shipped";
  }
  if (sent !== "PARTIALLY_FULFILLED") {
    // Refunded in full before anything was sent.
    if (paid === "REFUNDED" || lineItems.nodes.every((i) => i.currentQuantity === 0)) return "cancelled";
  }
  // Such as a download.
  if (sent === "FULFILLMENT_NOT_REQUIRED") return "delivered";
  return paid === "VOIDED" || paid === "EXPIRED" ? "waiting" : "new";
}

export function readShopifyOrder(data: unknown): Read {
  // Such as #1001, which is what the seller sees in Shopify.
  const reference = z.object({ name: z.string().min(1) }).safeParse(data).data?.name;
  const parsed = shopifyOrder.safeParse(data);
  if (!reference || !parsed.success) return { reference };
  const order = parsed.data;
  const status = statusOf(order);
  const to = order.shippingAddress ?? order.billingAddress;
  return {
    reference,
    order: {
      reference,
      placedAt: order.createdAt,
      status,
      // Shopify does so as soon as an order is placed, paid or not.
      tookStock: status !== "cancelled",
      trackingNumber: [...new Set(parcelsOf(order).flatMap((f) => f.trackingInfo.flatMap((t) => t.number || [])))].join(", "),
      customerName: to?.name ?? "",
      customerPhone: to?.phone || order.phone || "",
      country: to?.countryCodeV2 ?? "",
      city: to?.city ?? "",
      address: [to?.company, to?.address1, to?.address2, to?.province, to?.zip].filter((p) => p?.trim()).join(", "),
      items: order.lineItems.nodes
        // Nothing leaves the shelf for a gift card.
        .filter((i) => !i.isGiftCard)
        .map(({ sku, name, quantity, currentQuantity, discountedUnitPriceAfterAllDiscountsSet: { shopMoney }, taxLines }) => {
          const tax = order.taxesIncluded && quantity > 0 ? taxLines.reduce((n, t) => n + t.priceSet.shopMoney.amount, 0) / quantity : 0;
          return {
            sku: sku ?? "",
            title: name,
            // A cancelled order has none left, but did have them.
            quantity: status === "cancelled" ? quantity : currentQuantity,
            price: { amount: Math.max(0, shopMoney.amount - tax), currency: shopMoney.currencyCode },
          };
        }),
    },
  };
}

const shopifyVariant = z.object({
  sku: text,
  price: z.coerce.number(),
  inventoryQuantity: z.number().nullish(),
  barcodes: z.object({ nodes: z.array(z.object({ value: text })) }).nullish(),
  selectedOptions: z.array(z.object({ name: z.string(), value: z.string() })),
  inventoryItem: z.object({ tracked: z.boolean(), unitCost: z.object({ amount: z.coerce.number() }).nullish() }),
});
const shopifyProduct = z.object({
  id: z.string(),
  title: z.string(),
  descriptionHtml: text,
  vendor: text,
  productType: text,
  status: z.string(),
  isGiftCard: z.boolean(),
  hasOnlyDefaultVariant: z.boolean(),
  hasVariantsThatRequiresComponents: z.boolean(),
  category: z.object({ name: z.string() }).nullish(),
  options: z.array(z.object({ name: z.string() })),
  media: z.object({ nodes: z.array(z.object({ image: z.object({ url: text }).nullish() })) }),
  variants: rows,
});
type ShopifyProduct = z.infer<typeof shopifyProduct>;

function readShopifyProduct(product: ShopifyProduct, variants: z.infer<typeof shopifyVariant>[]): StoreProduct {
  const label = (s: string) => s.trim().slice(0, 60);
  // One without options has a made-up one, called Title.
  const options = product.hasOnlyDefaultVariant ? [] : product.options.map((o) => label(o.name));
  return {
    name: product.title.trim(),
    description: plainText(product.descriptionHtml),
    brand: product.vendor?.trim() ?? "",
    category: product.productType?.trim() || product.category?.name || "",
    status: product.status === "DRAFT" ? "draft" : "active",
    images: product.media.nodes.flatMap((m) => m.image?.url || []),
    optionNames: options,
    variants: variants.map((v) => ({
      sku: v.sku?.trim() ?? "",
      barcode: v.barcodes?.nodes[0]?.value?.trim() ?? "",
      options: options.length ? Object.fromEntries(v.selectedOptions.map((o) => [label(o.name), label(o.value)])) : {},
      price: v.price,
      cost: v.inventoryItem.unitCost?.amount,
      stock: v.inventoryItem.tracked ? (v.inventoryQuantity ?? undefined) : undefined,
    })),
  };
}

const reply = z.object({
  data: z.record(z.string(), z.unknown()).nullish(),
  errors: z
    .union([z.array(z.object({ message: z.string(), extensions: z.object({ code: text }).nullish() })), z.unknown().transform(() => [])])
    .optional(),
  extensions: z
    .object({
      cost: z
        .object({
          requestedQueryCost: z.number(),
          throttleStatus: z.object({ currentlyAvailable: z.number(), restoreRate: z.number().positive() }),
        })
        .optional()
        .catch(undefined),
    })
    .optional()
    .catch(undefined),
});

const unreadable = (what: string) => new StoreError(`Shopify sent the store's ${what} in a form Stoklix can't read.`);

/** Talks to a Shopify store through an app of its own. Only ever reads. Tests pass their own `fetch`. */
export function createShopify(send: typeof fetch = fetch, pause: (ms: number) => Promise<unknown> = wait) {
  /** What signing in gave, as it lasts a day. By a fingerprint, so that no secret lies around. */
  const tokens = new Map<string, { token: string; until: number }>();
  const fingerprint = (store: string, keys: ShopifyKeys) =>
    createHash("sha256").update(JSON.stringify([store, keys.clientId, keys.clientSecret])).digest("hex");

  const call = async (store: string, path: string, init: RequestInit) => {
    let res: Response;
    let body: string;
    try {
      res = await send(`https://${store}/admin/${path}`, {
        ...init,
        method: "POST",
        // A forward could lead elsewhere with the keys.
        redirect: "manual",
        headers: { accept: "application/json", "user-agent": "Stoklix/1.0", ...init.headers },
        signal: AbortSignal.timeout(30_000),
      });
      body = await res.text();
    } catch {
      throw new StoreError("Shopify couldn't be reached. It will be tried again.");
    }
    if (res.status === 404 || (res.status >= 300 && res.status < 400)) {
      throw new StoreError("There's no Shopify store at this address. Copy the one that ends in .myshopify.com from Settings, Domains.");
    }
    if (res.status === 402 || res.status === 423) {
      throw new StoreError("Shopify has paused this store. Open it in Shopify to see why.");
    }
    if (res.status >= 500) throw new StoreError(`Shopify answered with an error (${res.status}). It will be tried again.`);
    return { status: res.status, body };
  };

  async function signIn(keys: ShopifyKeys, store: string) {
    const { status, body } = await call(store, "oauth/access_token", {
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: keys.clientId, client_secret: keys.clientSecret }),
    });
    const given = z
      .object({ access_token: z.string().min(1), scope: z.string().catch(""), expires_in: z.number().catch(3600) })
      .safeParse(tryJson(body)).data;
    if (status !== 200 || !given) {
      if (body.includes("shop_not_permitted")) {
        throw new StoreError("This app and this store belong to different Shopify accounts. Make the app in the account that owns the store.");
      }
      if (body.includes("app_not_installed")) {
        throw new StoreError("The app isn't installed on this store yet. Open it in the Dev Dashboard and choose Install app.");
      }
      if (status === 429) throw new StoreError("Shopify asked us to slow down. It will be tried again.");
      throw new StoreError("Shopify doesn't accept this client ID and secret. Copy both again from the app's Settings.");
    }
    const allowed = given.scope.split(/[\s,]+/);
    const missing = scopes.filter((s) => !allowed.includes(s) && !allowed.includes(s.replace("read_", "write_")));
    if (missing.length) {
      throw new StoreError(
        `The app isn't allowed ${missing.join(", ")}. Add ${missing.length === 1 ? "it" : "them"} under Versions, release, and approve it on the store.`,
      );
    }
    // A little less than it lasts, so that it can't run out halfway.
    tokens.set(fingerprint(store, keys), { token: given.access_token, until: Date.now() + (given.expires_in - 600) * 1000 });
    return given.access_token;
  }

  async function ask(store: string, keys: ShopifyKeys, query: string, variables: Record<string, unknown> = {}) {
    let fresh = false;
    for (let tries = 1; ; tries++) {
      const kept = tokens.get(fingerprint(store, keys));
      const token = kept && kept.until > Date.now() ? kept.token : ((fresh = true), await signIn(keys, store));
      const { status, body } = await call(store, `api/${VERSION}/graphql.json`, {
        body: JSON.stringify({ query, variables }),
        headers: { "content-type": "application/json", "x-shopify-access-token": token },
      });
      if (status === 401 || status === 403) {
        tokens.delete(fingerprint(store, keys));
        // What was kept may have been withdrawn since, as after installing the app again.
        if (!fresh) continue;
        throw new StoreError("Shopify refused access to this store. Check that the app is still installed on it.");
      }
      const { data: answer } = reply.safeParse(tryJson(body));
      const errors = answer?.errors ?? [];
      if (status === 429 || errors.some((e) => e.extensions?.code === "THROTTLED")) {
        if (tries >= 6) throw new StoreError("Shopify asked us to slow down. It will be tried again.");
        const cost = answer?.extensions?.cost;
        const short = cost ? (cost.requestedQueryCost - cost.throttleStatus.currentlyAvailable) / cost.throttleStatus.restoreRate : 2;
        await pause(Math.min(10, Math.max(1, short)) * 1000);
        continue;
      }
      const refused = errors.filter((e) => e.extensions?.code === "ACCESS_DENIED" || /not approved|access denied/i.test(e.message));
      const data = answer?.data;
      if (status !== 200 || !data || errors.length > refused.length) {
        if (refused.length && refused.length === errors.length) throw noAccess();
        if (errors[0]) console.error("Shopify answered with an error:", errors[0].message);
        throw new StoreError(`Shopify couldn't answer (${errors[0]?.extensions?.code ?? status}). It will be tried again.`);
      }
      // Without leave to see customers' details those are just empty, which is fine. The orders themselves are not.
      if (refused.length && Object.values(data).some((v) => v === null)) {
        tokens.delete(fingerprint(store, keys));
        throw noAccess();
      }
      return data;
    }
  }
  const noAccess = () =>
    new StoreError(
      "Shopify doesn't let this app see orders yet. In the Dev Dashboard, open the app's Settings, then Access requests, and ask for protected customer data.",
    );

  /** The rows that didn't fit in the first answer. */
  async function rest(store: string, keys: ShopifyKeys, first: Rows, query: string, id: string, parent: string, field: string, max = Infinity) {
    const all = [...first.nodes];
    let { pageInfo: at } = first;
    while (at.hasNextPage && all.length <= max) {
      const data = await ask(store, keys, query, { id, after: at.endCursor });
      const next = z.object({ [parent]: z.object({ [field]: rows }) }).safeParse(data).data?.[parent]?.[field];
      if (!next?.nodes.length) throw unreadable(parent === "order" ? "orders" : "products");
      all.push(...next.nodes);
      at = next.pageInfo;
    }
    return all;
  }

  async function* ordersLike(store: string, keys: ShopifyKeys, query: string): AsyncGenerator<Read[]> {
    let after: string | null | undefined;
    do {
      const found = rows.safeParse((await ask(store, keys, ORDERS, { query, after })).orders).data;
      if (!found) throw unreadable("orders");
      const orders: Read[] = [];
      for (const data of found.nodes) {
        const long = z.looseObject({ id: z.string(), lineItems: rows }).safeParse(data).data;
        const nodes = long?.lineItems.pageInfo.hasNextPage && (await rest(store, keys, long.lineItems, MORE_ITEMS, long.id, "order", "lineItems"));
        orders.push(readShopifyOrder(nodes ? { ...long, lineItems: { nodes } } : data));
      }
      yield orders;
      after = found.pageInfo.hasNextPage ? found.pageInfo.endCursor : null;
    } while (after);
  }
  const named = (name: string) => `name:"${name.replace(/["\\]/g, "\\$&")}"`;
  const changedSince = (since: Date) => `updated_at:>='${since.toISOString()}'`;

  return {
    name: "Shopify",
    async check(keys, store) {
      // Anew, as the app may have been given more rights since.
      tokens.delete(fingerprint(store, keys));
      const { shop } = await ask(store, keys, CHECK);
      const { name, currencyCode: currency } = z.object({ name: z.string(), currencyCode: z.string() }).parse(shop);
      if (!(currencies as readonly string[]).includes(currency)) {
        throw new StoreError(`The store sells in ${currency}, which Stoklix doesn't support yet.`);
      }
      return { name: name.trim().slice(0, 200) || store, currency };
    },
    async open(keys, store) {
      return {
        async *changes(since) {
          for await (const orders of ordersLike(store, keys, changedSince(since))) yield { orders };
        },
        async order(reference) {
          // The search also finds numbers that only look alike.
          for await (const orders of ordersLike(store, keys, named(reference))) {
            const match = orders.find((o) => o.reference === reference);
            if (match) return match;
          }
        },
        async unsettled(references, since) {
          const lists = ["status:open AND (financial_status:voided OR financial_status:expired)", changedSince(since)];
          for (let i = 0; i < references.length; i += 25) lists.push(references.slice(i, i + 25).map(named).join(" OR "));
          const all: Read[] = [];
          for (const list of lists) for await (const orders of ordersLike(store, keys, list)) all.push(...orders);
          return all;
        },
        async products(after) {
          const data = await ask(store, keys, PRODUCTS, { after });
          const found = rows.safeParse(data.products).data;
          if (!found) throw unreadable("products");
          const skipped: { name: string; message: string }[] = [];
          const products: StoreProduct[] = [];
          for (const node of found.nodes) {
            const product = shopifyProduct.safeParse(node).data;
            const name = product?.title ?? z.object({ title: z.string() }).safeParse(node).data?.title ?? "A product without a name";
            const skip = (message: string) => skipped.push({ name, message });
            if (!product) skip("Shopify sent it in a form Stoklix can't read.");
            else if (product.isGiftCard) skip("It is a gift card, so it has no stock.");
            else if (product.hasVariantsThatRequiresComponents) skip("It is a bundle of other products, which are added by themselves.");
            else {
              const all = await rest(store, keys, product.variants, MORE_VARIANTS, product.id, "product", "variants", MAX_VARIANTS);
              const variants = z.array(shopifyVariant).safeParse(all).data;
              if (all.length > MAX_VARIANTS) skip(`It has more than ${MAX_VARIANTS} variations, the most a product can have here.`);
              else if (!variants) skip("Shopify sent its variations in a form Stoklix can't read.");
              else products.push(readShopifyProduct(product, variants));
            }
          }
          return {
            products,
            skipped,
            currency: z.object({ currencyCode: z.string() }).safeParse(data.shop).data?.currencyCode,
            read: found.nodes.length,
            next: (found.pageInfo.hasNextPage && found.pageInfo.endCursor) || undefined,
            total: z.object({ count: z.number() }).safeParse(data.productsCount).data?.count,
          };
        },
      };
    },
  } satisfies Source<ShopifyKeys>;
}
export type Shopify = ReturnType<typeof createShopify>;

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
