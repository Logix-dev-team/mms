import { z } from "zod";
import { HttpError, StoreError } from "./errors.ts";
import { plainText } from "./plain-text.ts";
import { publicGet, type Answer } from "./public-get.ts";
import { currencies } from "./schemas.ts";
import type { Read, Source, StoreOrder, StoreProduct } from "./sync.ts";

const PAGE = 100;
/** Each product with variations takes a request of its own, and a page has to be done within half a minute. */
const PRODUCTS = 10;
/** Far more than any shop changes between two checks. Stops one that never ends its list. */
const MAX_PAGES = 500;

export const wooKeys = z.object({
  consumerKey: z.string().trim().regex(/^ck_\w+$/, "A consumer key starts with ck_. Copy the whole key.").max(200),
  consumerSecret: z.string().trim().regex(/^cs_\w+$/, "A consumer secret starts with cs_. Copy the whole key.").max(200),
});
export type WooKeys = z.infer<typeof wooKeys>;

/** The shop's address as people copy it, such as myshop.com/wp-admin/, made into https://myshop.com. */
export const shopAddress = z
  .string()
  .trim()
  .max(500)
  .transform((text, ctx) => {
    const url = URL.parse(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!url || !url.hostname.includes(".") || url.username || url.password) {
      ctx.addIssue({ code: "custom", message: "Enter the shop's web address, such as myshop.com." });
      return z.NEVER;
    }
    return `https://${url.host}${url.pathname.replace(/\/wp-(admin|login|json).*$/, "").replace(/\/+$/, "")}`;
  });

const text = z.string().nullish();
const person = z
  .object({
    first_name: text,
    last_name: text,
    company: text,
    address_1: text,
    address_2: text,
    city: text,
    state: text,
    postcode: text,
    country: text,
    phone: text,
  })
  .partial()
  .optional();
/** What we read of an order, from WooCommerce's REST API v3. */
const wooOrder = z.object({
  status: z.string(),
  currency: z.string(),
  /** Without a time zone, as its name already says. */
  date_created_gmt: z.string().transform((s) => new Date(`${s.replace(/Z$/, "")}Z`)).pipe(z.date()),
  billing: person,
  shipping: person,
  line_items: z.array(
    z.object({
      name: text,
      sku: text,
      quantity: z.number().int(),
      /** For all units, after discounts and before tax. */
      total: z.coerce.number().min(0).max(20_000_000),
    }),
  ),
});

const statuses: Record<string, StoreOrder["status"]> = {
  processing: "new",
  completed: "delivered",
  cancelled: "cancelled",
  failed: "cancelled",
  refunded: "cancelled",
};

/** When WooCommerce takes the items of an order out of its stock. "On hold" is waiting for a bank transfer. */
const tookStock = ["processing", "on-hold", "completed"];

export function readWooOrder(data: unknown): Read {
  const id = z.object({ id: z.number().int() }).safeParse(data).data?.id;
  const reference = id === undefined ? undefined : String(id);
  const parsed = wooOrder.safeParse(data);
  if (!reference || !parsed.success) return { reference };
  const { status, currency, date_created_gmt, billing, shipping, line_items } = parsed.data;
  // A shop that only asks for one address leaves the other one empty.
  const to = shipping?.address_1 || shipping?.city ? shipping : billing;
  const join = (parts: (string | null | undefined)[], by: string) => parts.filter((p) => p?.trim()).join(by);
  return {
    reference,
    order: {
      reference,
      placedAt: date_created_gmt,
      status: statuses[status] ?? "waiting",
      tookStock: tookStock.includes(status),
      customerName: join([to?.first_name, to?.last_name], " ") || join([billing?.first_name, billing?.last_name], " "),
      customerPhone: to?.phone || billing?.phone || "",
      country: to?.country ?? "",
      city: to?.city ?? "",
      address: join([to?.company, to?.address_1, to?.address_2, to?.state, to?.postcode], ", "),
      items: line_items.map(({ name, sku, quantity, total }) => ({
        sku: sku ?? "",
        title: name ?? "",
        quantity,
        price: { amount: quantity > 0 ? total / quantity : 0, currency },
      })),
    },
  };
}

const counted = { manage_stock: z.union([z.boolean(), z.string()]).nullish(), stock_quantity: z.number().nullish() };
const sellable = { sku: text, price: z.union([z.string(), z.number()]).nullish(), global_unique_id: text, ...counted };
const attribute = z.object({ id: z.number().nullish(), name: z.string() });
const wooProduct = z.object({
  id: z.number().int(),
  name: z.string(),
  type: z.string(),
  status: z.string(),
  description: text,
  short_description: text,
  categories: z.array(z.object({ name: z.string() })).nullish(),
  /** Only in newer versions of WooCommerce. */
  brands: z.array(z.object({ name: z.string() })).nullish(),
  images: z.array(z.object({ src: text })).nullish(),
  attributes: z.array(attribute.extend({ variation: z.boolean().nullish() })).nullish(),
  ...sellable,
});
type WooProduct = z.infer<typeof wooProduct>;
const wooVariation = z.object({ attributes: z.array(attribute.extend({ option: z.string() })).nullish(), ...sellable });
type WooVariation = z.infer<typeof wooVariation>;

/** Undefined when WooCommerce doesn't count it, or when variations share one count, which can't be split. */
const stockOf = ({ manage_stock, stock_quantity }: Pick<WooVariation, "manage_stock" | "stock_quantity">) =>
  manage_stock === true ? (stock_quantity ?? undefined) : undefined;

function readWooProduct(product: WooProduct, variations?: WooVariation[]): StoreProduct {
  const options = variations ? (product.attributes ?? []).filter((a) => a.variation) : [];
  const same = (a: z.infer<typeof attribute>, b: z.infer<typeof attribute>) =>
    a.id ? a.id === b.id : a.name.toLowerCase() === b.name.toLowerCase();
  const label = (s: string) => plainText(s).slice(0, 60);
  return {
    name: plainText(product.name),
    description: plainText(product.description) || plainText(product.short_description),
    brand: plainText(product.brands?.[0]?.name),
    category: plainText(product.categories?.[0]?.name),
    status: product.status === "publish" ? "active" : "draft",
    images: (product.images ?? []).flatMap((i) => i.src || []),
    optionNames: options.map((o) => label(o.name)),
    variants: (variations ?? [product]).map((v) => ({
      sku: v.sku?.trim() ?? "",
      barcode: v.global_unique_id?.trim() ?? "",
      // A variation can leave a choice open, such as any size.
      options: Object.fromEntries(
        options.map((o) => [label(o.name), label((v as WooVariation).attributes?.find((a) => same(o, a))?.option ?? "") || "Any"]),
      ),
      price: v.price === "" || v.price == null || !Number.isFinite(Number(v.price)) ? undefined : Number(v.price),
      // One that has a single variation shares its count with nobody.
      stock: stockOf(v) ?? (variations?.length === 1 ? stockOf(product) : undefined),
    })),
  };
}

/** Talks to a WordPress shop that runs WooCommerce. Only ever reads. Tests pass their own `get`. */
export function createWooCommerce(get: (address: string, headers: Record<string, string>) => Promise<Answer> = publicGet) {
  async function read(store: string, { consumerKey, consumerSecret }: WooKeys, path: string) {
    let answer: Answer;
    try {
      answer = await get(`${store}/wp-json/wc/v3/${path}`, {
        authorization: `Basic ${Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64")}`,
        accept: "application/json",
        "user-agent": "Stoklix/1.0",
      });
    } catch (e) {
      throw e instanceof StoreError ? e : new StoreError("The shop couldn't be reached. Check its address, and that it is online.");
    }
    const { status, headers } = answer;
    const body = tryJson(answer.text);
    if (status === 200 && body !== undefined) {
      return { body, pages: Number(headers["x-wp-totalpages"]) || 1, total: Number(headers["x-wp-total"]) || undefined };
    }
    if (status >= 300 && status < 400) {
      const to = URL.parse(String(headers.location ?? ""), store)?.origin;
      throw new StoreError(`This address forwards to ${to ?? "another one"}. Enter that one instead.`);
    }
    const code = z.object({ code: z.string() }).safeParse(body).data?.code;
    if (status === 404 && /^woocommerce_rest_\w*invalid_id$/.test(code ?? "")) return undefined;
    if (status === 401 || (status === 403 && code)) {
      throw new StoreError(
        "The shop doesn't accept these keys. Copy both again, and check that the key may read and belongs to an administrator or shop manager.",
      );
    }
    if (status === 404 || status === 200) {
      throw new StoreError(
        "There's no WooCommerce at this address. Check the address, and that Permalinks in WordPress is set to anything but Plain.",
      );
    }
    if (status === 403) throw new StoreError("The shop's security blocked Stoklix. Ask whoever hosts it to allow /wp-json/wc/v3/.");
    throw new StoreError(`The shop answered with an error (${status}). It will be tried again.`);
  }

  /** Every row of a list, in the order of their numbers, so that a new one can't push another past the page being read. */
  async function* pagesOf(store: string, keys: WooKeys, path: string, what: string) {
    let pages = 1;
    for (let page = 1; page <= pages; page++) {
      if (page > MAX_PAGES) throw new StoreError(`The shop has more ${what} than Stoklix can read at once.`);
      const found = await read(store, keys, `${path}orderby=id&order=asc&per_page=${PAGE}&page=${page}`);
      if (!found) return;
      if (!Array.isArray(found.body)) throw new StoreError(`The shop sent its ${what} in a form Stoklix can't read.`);
      pages = found.pages;
      yield found.body as unknown[];
    }
  }
  const changedSince = (since: Date) => `modified_after=${since.toISOString().slice(0, 19)}&dates_are_gmt=true&`;

  return {
    name: "the shop",
    async check(keys, store) {
      const found = await read(store, keys, "orders?per_page=1");
      if (!Array.isArray(found?.body)) throw new StoreError("There's no WooCommerce at this address. Check the address.");
      // Nice to know, but a key may not be allowed to see it.
      const answer = await read(store, keys, "data/currencies/current").catch(() => undefined);
      const currency = z.object({ code: z.string() }).safeParse(answer?.body).data?.code;
      if (currency && !(currencies as readonly string[]).includes(currency)) {
        throw new StoreError(`The shop sells in ${currency}, which Stoklix doesn't support yet.`);
      }
      return { name: new URL(store).hostname.replace(/^www\./, ""), currency };
    },
    async open(keys, store) {
      return {
        async *changes(since) {
          for await (const orders of pagesOf(store, keys, `orders?${changedSince(since)}`, "changed orders")) {
            yield { orders: orders.map(readWooOrder) };
          }
        },
        async order(reference) {
          const found = await read(store, keys, `orders/${encodeURIComponent(reference)}`);
          return found && readWooOrder(found.body);
        },
        async unsettled(references, since) {
          const lists = ["status=on-hold&", changedSince(since)];
          for (let i = 0; i < references.length; i += PAGE) lists.push(`include=${references.slice(i, i + PAGE).join(",")}&`);
          const orders: Read[] = [];
          for (const list of lists) {
            for await (const rows of pagesOf(store, keys, `orders?${list}`, "orders")) orders.push(...rows.map(readWooOrder));
          }
          return orders;
        },
        async products(after = "1") {
          const page = /^\d{1,5}$/.test(after) ? Number(after) : 0;
          if (!page) throw new HttpError(400, "There is no such page of products.");
          const found = await read(store, keys, `products?orderby=id&order=asc&per_page=${PRODUCTS}&page=${page}`);
          if (!found || !Array.isArray(found.body)) throw new StoreError("The shop sent its products in a form Stoklix can't read.");
          const skipped: { name: string; message: string }[] = [];
          const readOne = async (data: unknown): Promise<StoreProduct[]> => {
            const { data: product } = wooProduct.safeParse(data);
            const name = plainText(product?.name ?? z.object({ name: z.string() }).safeParse(data).data?.name) || "A product without a name";
            const skip = (message: string) => (skipped.push({ name, message }), []);
            if (!product) return skip("The shop sent it in a form Stoklix can't read.");
            if (product.type === "grouped") return skip("It only groups other products, which are added by themselves.");
            if (product.type === "external") return skip("It is sold on another website, so it has no stock here.");
            if (!product.type.startsWith("variable")) return [readWooProduct(product)];
            const rows: unknown[] = [];
            for await (const more of pagesOf(store, keys, `products/${product.id}/variations?`, "variations")) rows.push(...more);
            const variations = z.array(wooVariation).safeParse(rows).data;
            if (!variations) return skip("The shop sent its variations in a form Stoklix can't read.");
            return variations.length ? [readWooProduct(product, variations)] : skip("It has no variations yet.");
          };
          const products: StoreProduct[][] = [];
          // A few at a time, so as not to slow the shop down for its customers.
          for (let i = 0; i < found.body.length; i += 3) products.push(...(await Promise.all(found.body.slice(i, i + 3).map(readOne))));
          const answer = await read(store, keys, "data/currencies/current").catch(() => undefined);
          return {
            products: products.flat(),
            skipped,
            currency: z.object({ code: z.string() }).safeParse(answer?.body).data?.code,
            read: found.body.length,
            next: found.body.length === PRODUCTS ? String(page + 1) : undefined,
            total: found.total,
          };
        },
      };
    },
  } satisfies Source<WooKeys>;
}
export type WooCommerce = ReturnType<typeof createWooCommerce>;

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
