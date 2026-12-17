import { z } from "zod";
import { StoreError } from "./errors.ts";
import { plainText } from "./plain-text.ts";
import { publicGet, type Answer } from "./public-get.ts";
import { currencies } from "./schemas.ts";
import type { Read, Source, StoreProduct } from "./sync.ts";

/*
 * A website somebody built themselves. It answers in the form we ask for, which its developer reads about in
 * apps/web/lib/website-guide.ts. Change both together, and only ever add to it: websites out there rely on it.
 */

/** Stops a website that never ends its list. */
const MAX_PAGES = 1000;

export const websiteKeys = z.object({
  key: z
    .string()
    .trim()
    .min(20, "Use a key of at least 20 characters, so that it can't be guessed.")
    .max(200)
    .regex(/^[\x21-\x7e]+$/, "A key can only have letters, digits and signs, without spaces."),
});
export type WebsiteKeys = z.infer<typeof websiteKeys>;

export const websiteAddress = z
  .string()
  .trim()
  .max(500)
  .transform((text, ctx) => {
    const url = URL.parse(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    if (!url || url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) {
      ctx.addIssue({ code: "custom", message: "Enter the address your developer gave you. It starts with https://." });
      return z.NEVER;
    }
    url.hash = "";
    return url.href;
  });

const text = z.string().nullish();
const amount = z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/, "has to be a number such as 19.99").transform(Number)]).pipe(z.number().min(0).max(20_000_000));
/** Some languages write a number as text. */
const reference = z.union([z.string().trim().min(1), z.number().int().transform(String)]).pipe(z.string().max(200));
const time = z.iso.datetime({ offset: true, error: "has to be a time such as 2026-12-17T09:30:00Z" }).transform((s) => new Date(s));

const websiteOrder = z.object({
  reference,
  placed_at: time,
  status: z.enum(["waiting", "new", "shipped", "delivered", "cancelled"]),
  currency: z.string().length(3),
  tracking_number: text,
  customer: z.object({ name: text, phone: text, address: text, city: text, country: text }).nullish(),
  items: z.array(z.object({ sku: text, name: text, quantity: z.number().int().min(0), price: amount })),
});
const websiteProduct = z.object({
  name: z.string().trim().min(1),
  description: text,
  brand: text,
  category: text,
  status: z.enum(["active", "draft"]).nullish(),
  images: z.array(z.string()).nullish(),
  variants: z
    .array(
      z.object({
        sku: z.union([z.string(), z.number().transform(String)]).nullish(),
        barcode: z.union([z.string(), z.number().transform(String)]).nullish(),
        options: z.record(z.string(), z.string()).nullish(),
        price: amount.nullish(),
        cost: amount.nullish(),
        stock: z.number().nullish(),
      }),
    )
    .min(1),
});

/** What is wrong and where, for the developer: "items.0.price: ...". */
const why = ({ issues: [issue] }: z.ZodError) => `${issue!.path.join(".") || "It"}: ${issue!.message}`.slice(0, 300);

export function readWebsiteOrder(data: unknown): Read {
  const known = z.object({ reference }).safeParse(data).data?.reference;
  const parsed = websiteOrder.safeParse(data);
  if (!parsed.success) return { reference: known, problem: `Your website sent this order in a form Stoklix can't read. ${why(parsed.error)}` };
  const { placed_at, status, currency, tracking_number, customer, items } = parsed.data;
  return {
    reference: parsed.data.reference,
    order: {
      reference: parsed.data.reference,
      placedAt: placed_at,
      status,
      // What the instructions ask for.
      tookStock: status !== "waiting" && status !== "cancelled",
      trackingNumber: tracking_number ?? "",
      customerName: customer?.name ?? "",
      customerPhone: customer?.phone ?? "",
      address: customer?.address ?? "",
      city: customer?.city ?? "",
      country: customer?.country?.toUpperCase() ?? "",
      items: items.map(({ sku, name, quantity, price }) => ({
        sku: sku ?? "",
        title: name ?? "",
        quantity,
        price: { amount: price, currency: currency.toUpperCase() },
      })),
    },
  };
}

function readWebsiteProduct(product: z.infer<typeof websiteProduct>): StoreProduct {
  const label = (s: string) => s.trim().slice(0, 60);
  const options = new Map<string, string>();
  for (const name of product.variants.flatMap((v) => Object.keys(v.options ?? {})).map(label)) {
    if (!options.has(name.toLowerCase())) options.set(name.toLowerCase(), name);
  }
  options.delete("");
  return {
    name: product.name,
    description: plainText(product.description),
    brand: product.brand?.trim() ?? "",
    category: product.category?.trim() ?? "",
    status: product.status ?? "active",
    images: product.images ?? [],
    optionNames: [...options.values()],
    variants: product.variants.map((v) => {
      const own = new Map(Object.entries(v.options ?? {}).map(([name, value]) => [label(name).toLowerCase(), label(value)]));
      return {
        sku: v.sku?.trim() ?? "",
        barcode: v.barcode?.trim() ?? "",
        options: Object.fromEntries([...options].map(([key, name]) => [name, own.get(key) || "Any"])),
        price: v.price ?? undefined,
        cost: v.cost ?? undefined,
        stock: v.stock ?? undefined,
      };
    }),
  };
}

const ordersPage = z.object({ orders: z.array(z.unknown()), more: z.boolean() });
const productsPage = z.object({ products: z.array(z.unknown()), more: z.boolean(), total: z.number().int().min(0).nullish() });
const storeInfo = z.object({ name: z.string().trim().min(1).max(200), currency: z.string() });

/** Talks to a website that follows our instructions. Only ever reads. Tests pass their own `get`. */
export function createWebsite(get: (address: string, headers: Record<string, string>) => Promise<Answer> = publicGet) {
  async function ask(store: string, key: string | undefined, list: string, query: Record<string, string> = {}) {
    const url = new URL(store);
    for (const [name, value] of Object.entries({ list, ...query })) url.searchParams.set(name, value);
    try {
      return await get(url.href, {
        ...(key && { authorization: `Bearer ${key}` }),
        accept: "application/json",
        "user-agent": "Stoklix/1.0",
      });
    } catch (e) {
      throw e instanceof StoreError ? e : new StoreError("Your website couldn't be reached. Check its address, and that it is online.");
    }
  }

  async function read<T>(form: z.ZodType<T>, store: string, { key }: WebsiteKeys, list: string, query?: Record<string, string>): Promise<T> {
    const { status, headers, text } = await ask(store, key, list, query);
    if (status === 401 || status === 403) throw new StoreError("Your website doesn't accept this key. It has to be the same one as on the website.");
    if (status >= 300 && status < 400) {
      const to = URL.parse(String(headers.location ?? ""), store);
      throw new StoreError(`This address forwards to ${to ? to.origin + to.pathname : "another one"}. Enter that one instead.`);
    }
    if (status === 404) throw new StoreError("There's nothing at this address. Check it with your developer.");
    if (status !== 200) throw new StoreError(`Your website answered with an error (${status}) for list=${list}. It will be tried again.`);
    const body = tryJson(text);
    if (body === undefined) throw new StoreError(`Your website's answer for list=${list} isn't JSON. Ask your developer to check it.`);
    const parsed = form.safeParse(body);
    if (!parsed.success) throw new StoreError(`Your website's answer for list=${list} isn't as described. ${why(parsed.error)}`);
    return parsed.data;
  }

  async function* ordersLike(store: string, keys: WebsiteKeys, query: Record<string, string>) {
    for (let page = 1, more = true; more; page++) {
      if (page > MAX_PAGES) throw new StoreError("Your website's list of orders doesn't end. Ask your developer to check \"more\".");
      const found = await read(ordersPage, store, keys, "orders", { ...query, page: String(page) });
      yield found.orders.map(readWebsiteOrder);
      // An empty page is the end, whatever it says.
      more = found.more && found.orders.length > 0;
    }
  }
  const changedSince = (since: Date) => ({ changed_since: `${since.toISOString().slice(0, 19)}Z` });

  return {
    name: "your website",
    async check(keys, store) {
      const { name, currency: given } = await read(storeInfo, store, keys, "store");
      const currency = given.toUpperCase();
      if (!(currencies as readonly string[]).includes(currency)) {
        throw new StoreError(`Your website sells in ${currency}, which Stoklix doesn't support yet.`);
      }
      // Each list once, so that its developer hears now what isn't right. One odd row is no reason to stop.
      const orders = (await read(ordersPage, store, keys, "orders", { ...changedSince(new Date(Date.now() - 30 * 86_400_000)), page: "1" })).orders.map(readWebsiteOrder);
      if (orders.length && orders.every((o) => !o.order)) throw new StoreError(orders[0]!.problem!);
      const { products } = await read(productsPage, store, keys, "products", { page: "1" });
      const tried = products.map((p) => websiteProduct.safeParse(p));
      const wrong = tried.find((p) => !p.success);
      if (wrong?.error && tried.every((p) => !p.success)) {
        throw new StoreError(`Your website sent its products in a form Stoklix can't read. ${why(wrong.error)}`);
      }
      // These are customers' names and addresses.
      const open = await ask(store, undefined, "orders", { ...changedSince(new Date()), page: "1" });
      if (open.status === 200 && ordersPage.safeParse(tryJson(open.text)).success) {
        throw new StoreError("Your website also answers without the key, so anyone could read your orders. Ask your developer to fix that first.");
      }
      return { name, currency };
    },
    async open(keys, store) {
      return {
        async *changes(since) {
          for await (const orders of ordersLike(store, keys, changedSince(since))) yield { orders };
        },
        async order(number) {
          for await (const orders of ordersLike(store, keys, { reference: number })) {
            const match = orders.find((o) => o.reference === number);
            if (match) return match;
          }
        },
        async unsettled(references, since) {
          const all: Read[] = [];
          const lists: Record<string, string>[] = [changedSince(since)];
          for (let i = 0; i < references.length; i += 50) lists.push({ reference: references.slice(i, i + 50).join(",") });
          for (const query of lists) for await (const orders of ordersLike(store, keys, query)) all.push(...orders);
          return all;
        },
        async products(after = "1") {
          const page = /^\d{1,5}$/.test(after) ? Number(after) : 1;
          const { products: found, more, total } = await read(productsPage, store, keys, "products", { page: String(page) });
          const products: StoreProduct[] = [];
          const skipped: { name: string; message: string }[] = [];
          for (const data of found) {
            const product = websiteProduct.safeParse(data);
            if (product.success) products.push(readWebsiteProduct(product.data));
            else {
              const name = z.object({ name: z.string().trim().min(1) }).safeParse(data).data?.name ?? "A product without a name";
              skipped.push({ name, message: `Your website sent it in a form Stoklix can't read. ${why(product.error)}` });
            }
          }
          const { currency } = await read(storeInfo, store, keys, "store");
          return {
            products,
            skipped,
            currency: currency.toUpperCase(),
            read: found.length,
            next: more && found.length ? String(page + 1) : undefined,
            total: total ?? undefined,
          };
        },
      };
    },
  } satisfies Source<WebsiteKeys>;
}
export type Website = ReturnType<typeof createWebsite>;

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
