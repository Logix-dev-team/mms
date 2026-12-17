import type { Amazon } from "./amazon.ts";
import type { Db, Tx } from "./db/index.ts";
import { HttpError, StoreError } from "./errors.ts";
import { Prisma, type Connection, type Marketplace } from "./generated/prisma/client.ts";
import type { Noon } from "./noon.ts";
import { placeOrder, putBack } from "./orders.ts";
import type { Vault } from "./secrets.ts";
import type { Shopify } from "./shopify.ts";
import type { Website } from "./website.ts";
import type { WooCommerce } from "./woocommerce.ts";

/** An order as any store gives it to us. */
export type StoreOrder = {
  /** The store's own number for it. */
  reference: string;
  placedAt: Date;
  /** "waiting" until it is paid, which is when it is brought in. */
  status: "waiting" | "new" | "shipped" | "delivered" | "cancelled";
  trackingNumber?: string;
  customerName?: string;
  customerPhone?: string;
  country?: string;
  city?: string;
  address?: string;
  /** Each price is for one unit. Without a currency it is for free. */
  items: { sku: string; title: string; quantity: number; price?: { amount: number; currency?: string } }[];
  /** Whether the store has already taken the items out of its own stock. */
  tookStock?: boolean;
};
/** One order as far as it could be read: `order` is missing when only its number makes sense. `problem` may say why. */
export type Read = { reference?: string; order?: StoreOrder; problem?: string };

/** A product as a store gives it to us, not yet checked against our own rules. */
export type StoreProduct = {
  name: string;
  description: string;
  brand: string;
  category: string;
  status: "active" | "draft";
  images: string[];
  optionNames: string[];
  /** Amounts are for one unit. `stock` is missing when the store doesn't count it. */
  variants: { sku: string; barcode: string; options: Record<string, string>; price?: number; cost?: number; stock?: number }[];
};
export type StoreProducts = {
  products: StoreProduct[];
  /** Products of a kind that has no stock of its own, or that couldn't be read. */
  skipped: { name: string; message: string }[];
  currency?: string;
  /** How many products this page was about, and what to ask for the next one, if there is one. */
  read: number;
  next?: string;
  total?: number;
};

/** What every kind of store can do. `Keys` is kept locked in the database, and `store` says which one it is. */
export type Source<Keys> = {
  name: string;
  /** Tries the keys. Answers with what a new marketplace for the store starts with. */
  check(keys: Keys, store: string): Promise<{ name: string; currency?: string }>;
  open(keys: Keys, store: string): Promise<{
    /** Orders changed since a time, page by page. `until` is how far the answer reaches, if the store says so. */
    changes?(since: Date): AsyncIterable<{ orders: Read[]; until?: Date }>;
    /** One order by its number, or nothing once it is gone. */
    order?(reference: string): Promise<Read | undefined>;
    /** A page of products, for stores whose products can be brought in: the first one, or the `next` of an earlier one. */
    products?(after?: string): Promise<StoreProducts>;
    /** The same for a store that won't say which products it has: those with these SKUs, a few at a time. */
    lookUp?(skus: string[]): Promise<Pick<StoreProducts, "products" | "skipped" | "currency">>;
    /** The orders with these numbers, those waiting to be paid, and those changed since a time. */
    unsettled?(references: string[], since: Date): Promise<Read[]>;
  }>;
};
/** Where orders can come from, by the marketplace's channel. */
export type Sources = { amazon: Amazon; wordpress: WooCommerce; shopify: Shopify; noon: Noon; website: Website };
/** The others only have products to bring in. */
export const withOrders = ["amazon", "wordpress", "shopify", "website"] satisfies (keyof Sources)[];
export type Services = { sources: Sources; vault: Vault };

const MINUTE = 60_000;
/** Two stores of one Amazon account share a limit of about one search every three minutes. */
const EVERY = 10 * MINUTE;
/** Amazon's search doesn't cover the last two minutes, and a shop's clock can be a little off. */
const DELAY = 3 * MINUTE;
const RETRIES = 20;

const ago = (ms: number) => new Date(Date.now() - ms);

/** Brings every connection up to date that hasn't been for a while. */
export async function syncDue(db: Db, services: Services) {
  const due = await db.connection.findMany({
    where: { marketplace: { channel: { in: withOrders } }, OR: [{ checkedAt: null }, { checkedAt: { lt: ago(EVERY) } }] },
    orderBy: { checkedAt: "asc" },
  });
  for (const { marketplaceId } of due) await syncMarketplace(db, services, marketplaceId);
}

/** Keeps anyone else from reading the same store. Undefined when someone already is, unless they were cut off. */
export async function claim(db: Db, marketplaceId: string): Promise<Connection | undefined> {
  const [connection] = await db.connection.updateManyAndReturn({
    where: { marketplaceId, OR: [{ syncingSince: null }, { syncingSince: { lt: ago(15 * MINUTE) } }] },
    data: { syncingSince: new Date() },
  });
  return connection;
}

/** Brings in what changed in the store. False when that is already being done. What goes wrong is kept, to show. */
export async function syncMarketplace(db: Db, { sources, vault }: Services, marketplaceId: string) {
  const connection = await claim(db, marketplaceId);
  if (!connection) return false;

  let error = "";
  let name = "the store";
  let syncedUntil = connection.syncedUntil;
  try {
    const marketplace = await db.marketplace.findUniqueOrThrow({ where: { id: marketplaceId } });
    const source = sources[marketplace.channel as keyof Sources] as Source<unknown>;
    name = source.name;
    const store = await source.open(openKeys(vault, connection), connection.store);
    if (!store.changes || !store.order) throw new StoreError(`Orders can't be brought in from ${name} yet.`);
    const started = Date.now();
    const since = new Date(Math.min(connection.syncedUntil.getTime(), started - DELAY));
    const seen = new Set<string>();
    let until: Date | undefined;
    for await (const page of store.changes(since)) {
      for (const read of page.orders) {
        await importOrder(db, marketplace, connection, read);
        if (read.reference) seen.add(read.reference);
      }
      until ??= page.until;
    }
    // Only now, so that after a failure the same orders are looked at again. Those already here are left alone.
    syncedUntil = until ?? new Date(started - DELAY);

    const waiting = await db.importProblem.findMany({
      where: { marketplaceId },
      orderBy: { triedAt: "asc" },
      take: RETRIES,
    });
    for (const { reference } of waiting) {
      if (seen.has(reference)) continue;
      const read = await store.order(reference);
      if (read) await importOrder(db, marketplace, connection, read);
      else await db.importProblem.deleteMany({ where: { marketplaceId, reference } });
    }
  } catch (e) {
    error = e instanceof StoreError ? e.message : `Something went wrong while reading orders from ${name}. It will be tried again.`;
    if (!(e instanceof StoreError)) console.error(`${name} sync failed:`, e);
  }
  // It may have been disconnected meanwhile, which updateMany doesn't mind.
  await db.connection.updateMany({
    where: { marketplaceId },
    data: { syncingSince: null, checkedAt: new Date(), syncedUntil, error },
  });
  return true;
}

export function openKeys(vault: Vault, { secret, marketplaceId }: Connection) {
  try {
    return JSON.parse(vault.open(secret, marketplaceId)) as unknown;
  } catch {
    throw new StoreError("The saved keys can't be read, as the server's own key has changed. Enter them again.");
  }
}

/** Adds one order or moves it along, and notes why when that isn't possible. */
async function importOrder(
  db: Db,
  marketplace: Marketplace,
  { importFrom }: Connection,
  { reference, order, problem: unreadable }: Read,
) {
  if (!reference) {
    console.error(`An order without a number came for marketplace ${marketplace.id}.`);
    return;
  }
  const problem = { marketplaceId: marketplace.id, reference };
  let message: string;
  try {
    if (!order) throw stopped(unreadable ?? "This order came in a form Stoklix can't read. Add it by hand.");
    await db.$transaction(async (tx) => {
      await applyOrder(tx, marketplace, importFrom, order);
      await tx.importProblem.deleteMany({ where: problem });
    });
    return;
  } catch (e) {
    // One odd order mustn't hold up the rest. If the database is the trouble, noting this fails too and ends the check.
    if (!(e instanceof HttpError)) console.error("An imported order couldn't be saved:", e);
    message = e instanceof HttpError ? e.message : "This order couldn't be saved. The server's log says why.";
  }
  await db.importProblem.upsert({
    where: { marketplaceId_reference: problem },
    create: { ...problem, message },
    update: { message, triedAt: new Date() },
  });
}

const stopped = (message: string) => new HttpError(409, message);

async function applyOrder(tx: Tx, marketplace: Marketplace, importFrom: Date, order: StoreOrder) {
  const { status } = order;
  const trackingNumber = order.trackingNumber?.slice(0, 200) ?? "";
  const [match] = await tx.$queryRaw<{ id: string }[]>`
    select id from orders
    where marketplace_id = ${marketplace.id} and lower(reference) = ${order.reference.toLowerCase()}
    for update
  `;
  if (match) {
    const known = await tx.order.findUniqueOrThrow({ where: { id: match.id } });
    if (status === "cancelled" && known.status === "new") {
      await putBack(tx, known, "cancelled");
      await tx.order.update({ where: { id: known.id }, data: { status } });
      return;
    }
    // Only ever forwards, so that what someone changed here isn't undone.
    const steps: string[] = ["new", "shipped", "delivered"];
    const ahead = steps.includes(known.status) && steps.indexOf(status) > steps.indexOf(known.status);
    if (ahead || (trackingNumber && !known.trackingNumber)) {
      await tx.order.update({
        where: { id: known.id },
        data: { ...(ahead && { status: status as "shipped" | "delivered" }), trackingNumber: known.trackingNumber || trackingNumber },
      });
    }
    return;
  }

  // Earlier orders are already reflected in the stock that was counted here.
  if (order.placedAt < importFrom) return;
  if (status === "waiting" || status === "cancelled") return;

  const wanted = order.items.filter((i) => i.quantity > 0);
  if (!wanted.length) return;
  const skus = wanted.map((i) => i.sku.trim().toLowerCase());
  const matches = await tx.$queryRaw<{ id: string }[]>`
    select id from variants where marketplace_id = ${marketplace.id} and lower(sku) in (${Prisma.join(skus)})
  `;
  const found = await tx.variant.findMany({
    where: { id: { in: matches.map((m) => m.id) } },
    include: { product: true },
  });
  const lines = wanted.map(({ sku, title, quantity, price }, i) => {
    if (!skus[i]) throw stopped(`${title || "One of its products"} has no SKU in the store, so it can't be matched.`);
    const variant = found.find((v) => v.sku.toLowerCase() === skus[i]);
    if (!variant) throw stopped(`No product in ${marketplace.name} has the SKU ${sku}. Add one that does.`);
    if (!price) throw stopped(`The store hasn't given a price for ${variant.sku} yet.`);
    if (price.currency && price.currency !== variant.currency) {
      throw stopped(`${variant.sku} was sold in ${price.currency}, but is priced in ${variant.currency} here.`);
    }
    return { variant, product: variant.product, quantity, priceCents: Math.round(price.amount * 100) };
  });
  const short = (text = "") => text.trim().slice(0, 200);
  await placeOrder(
    tx,
    marketplace,
    {
      reference: order.reference,
      status,
      createdAt: order.placedAt,
      customerName: short(order.customerName),
      customerPhone: short(order.customerPhone),
      country: order.country?.match(/^[A-Z]{2}$/)?.[0] ?? "",
      city: short(order.city),
      address: order.address?.trim().slice(0, 1000) ?? "",
      trackingNumber,
    },
    lines,
  );
}

/**
 * Puts a store's example orders through the real import, in a marketplace with products made for it, then adds one
 * more and cancels it. All of it is undone before anyone else can see it.
 */
export async function rehearse(db: Db, workspaceId: string, examples: Read[]) {
  const list = examples.flatMap((r) => r.order ?? []);
  if (!list.length || list.length < examples.length) throw new StoreError("The example orders came in a form Stoklix can't read.");

  const undo = new Error("undo");
  let result: { orders: { reference: string; status: string; units: number }[]; stock: [number, number, number, number] } | undefined;
  try {
    await db.$transaction(async (tx) => {
      const marketplace = await tx.marketplace.create({
        data: { workspaceId, name: "Sandbox test", channel: "other", currency: "USD" },
      });
      for (const [sku, item] of new Map(list.flatMap((o) => o.items).map((i) => [i.sku.trim().toLowerCase(), i]))) {
        if (!sku) continue;
        const product = await tx.product.create({ data: { marketplaceId: marketplace.id, name: sku } });
        await tx.variant.create({
          data: {
            productId: product.id,
            marketplaceId: marketplace.id,
            sku,
            priceCents: 100,
            currency: item.price?.currency ?? "USD",
            stock: 10,
          },
        });
      }
      const units = async () => {
        const { _sum } = await tx.variant.aggregate({ where: { marketplaceId: marketplace.id }, _sum: { stock: true } });
        return _sum.stock ?? 0;
      };
      const always = new Date(0);
      const before = await units();
      for (const order of list) await applyOrder(tx, marketplace, always, order);
      const after = await units();
      const added = await tx.order.findMany({ where: { marketplaceId: marketplace.id } });
      const extra = { ...list[0]!, reference: "cancelled" };
      await applyOrder(tx, marketplace, always, { ...extra, status: "new" });
      const during = await units();
      await applyOrder(tx, marketplace, always, { ...extra, status: "cancelled" });
      result = {
        orders: added.map(({ reference, status }) => ({
          reference,
          status,
          units: list.find((o) => o.reference === reference)!.items.reduce((n, i) => n + i.quantity, 0),
        })),
        stock: [before, after, during, await units()],
      };
      throw undo;
    });
  } catch (e) {
    if (e !== undo) throw e;
  }
  return result!;
}
