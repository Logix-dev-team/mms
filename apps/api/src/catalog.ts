import { setTimeout as wait } from "node:timers/promises";
import type { Db, Tx } from "./db/index.ts";
import { conflict, fromDatabaseError, HttpError, StoreError } from "./errors.ts";
import { Prisma, type Connection, type Marketplace } from "./generated/prisma/client.ts";
import { currencies, productCreate } from "./schemas.ts";
import { changeStock, insertVariants } from "./stock.ts";
import { claim, openKeys, type Read, type Services, type Source, type Sources, type StoreProduct, type StoreProducts } from "./sync.ts";

type Found = {
  /** SKUs added, changed to match the store, and left as they were. */
  added: number;
  updated: number;
  kept: number;
  /** SKUs added without stock, as the store doesn't count it. */
  uncounted: string[];
  skipped: { name: string; message: string }[];
};
export type ImportedPage = Found & Pick<StoreProducts, "read" | "next" | "total">;

/** How many SKUs are looked up at once. */
const LOOKUPS = 20;

/**
 * Adds one page of a store's products here, matched by SKU. Those already here are left alone, or with `update` get the
 * store's price and stock. Nothing is changed in the store. A store that won't say which products it has is asked for
 * `skus`, and with `update` also for the ones already here.
 */
export async function importProducts(
  db: Db,
  { sources, vault }: Services,
  marketplace: Marketplace,
  { after, update, skus = [] }: { after?: string; update: boolean; skus?: string[] },
): Promise<ImportedPage> {
  // Orders mustn't come in meanwhile, as they change the same stock.
  let connection = await claim(db, marketplace.id);
  for (let i = 0; !connection && i < 5; i++) {
    await wait(2000);
    connection = await claim(db, marketplace.id);
  }
  if (!connection) throw conflict("This store is already being read. Try again in a moment.");
  let done = {};
  try {
    const source = sources[marketplace.channel as keyof Sources] as Source<unknown>;
    const store = await source.open(openKeys(vault, connection), connection.store);
    const { lookUp } = store;
    const page = lookUp ? lookUpPage(db, lookUp, marketplace.id, skus, update, after) : store.products?.(after);
    if (!page) throw new StoreError("Products can't be brought in from this kind of store yet.");
    const { products, skipped, currency: theirs, read, next, total } = await page;
    const currency = theirs ?? marketplace.currency;
    if (!currencies.some((c) => c === currency)) {
      throw new StoreError(`The shop sells in ${currency}, which Stoklix doesn't support yet.`);
    }
    const onTheWay = await unitsOnTheWay(db, connection, store.unsettled);
    const found: Found = { added: 0, updated: 0, kept: 0, uncounted: [], skipped };
    for (const product of products) {
      try {
        await db.$transaction((tx) => saveProduct(tx, marketplace, product, { currency, onTheWay, update, from: source.name }, found));
      } catch (e) {
        const known = e instanceof HttpError ? e : fromDatabaseError(e);
        if (!known) throw e;
        skipped.push({ name: product.name, message: known.message });
      }
    }
    // The checks for orders say when for the others.
    if (lookUp) done = { checkedAt: new Date(), error: "" };
    return { ...found, read, next, total };
  } finally {
    await db.connection.updateMany({ where: { marketplaceId: marketplace.id }, data: { syncingSince: null, ...done } });
  }
}

/** The asked-for SKUs come first and those already here after them, so that adding some doesn't shift the pages. */
async function lookUpPage(
  db: Db,
  lookUp: (skus: string[]) => Promise<Pick<StoreProducts, "products" | "skipped" | "currency">>,
  marketplaceId: string,
  asked: string[],
  update: boolean,
  after = "0",
): Promise<StoreProducts> {
  const here = update ? await db.variant.findMany({ where: { marketplaceId }, select: { sku: true }, orderBy: { sku: "asc" } }) : [];
  const all = new Map<string, string>();
  for (const sku of [...asked, ...here.map((v) => v.sku)]) if (!all.has(sku.toLowerCase())) all.set(sku.toLowerCase(), sku);
  const start = /^\d{1,6}$/.test(after) ? Number(after) : 0;
  const skus = [...all.values()].slice(start, start + LOOKUPS);
  const end = start + skus.length;
  return { ...(await lookUp(skus)), read: skus.length, next: end < all.size ? String(end) : undefined, total: all.size };
}

/**
 * Units by SKU that the store has already taken out of its stock, for orders that are still to come in here, less those
 * it put back for cancellations still to come in. Added to the store's stock, so that neither counts twice.
 */
async function unitsOnTheWay(
  db: Db,
  { marketplaceId, importFrom, syncedUntil }: Connection,
  unsettled?: (references: string[], since: Date) => Promise<Read[]>,
) {
  const units = new Map<string, number>();
  if (!unsettled) return units;
  const problems = await db.importProblem.findMany({ where: { marketplaceId }, select: { reference: true } });
  const read = await unsettled(problems.map((p) => p.reference), syncedUntil);
  // The same order can be in more than one list.
  const orders = new Map(read.flatMap(({ order }) => (order ? [[order.reference.toLowerCase(), order]] : [])));
  const here = await db.order.findMany({
    where: { marketplaceId, reference: { in: [...orders.values()].map((o) => o.reference) } },
    select: { reference: true, status: true },
  });
  const statuses = new Map(here.map((o) => [o.reference.toLowerCase(), o.status]));
  for (const [reference, { status, tookStock, placedAt, items }] of orders) {
    const known = statuses.get(reference);
    const takes = !known && tookStock && placedAt >= importFrom;
    const returns = known === "new" && status === "cancelled";
    if (!takes && !returns) continue;
    for (const { sku, quantity } of items) {
      const key = sku.trim().toLowerCase();
      units.set(key, (units.get(key) ?? 0) + (takes ? 1 : -1) * Math.max(0, quantity));
    }
  }
  return units;
}

async function saveProduct(
  tx: Tx,
  marketplace: Marketplace,
  product: StoreProduct,
  { currency, onTheWay, update, from }: { currency: string; onTheWay: Map<string, number>; update: boolean; from: string },
  found: Found,
) {
  // Counted apart, so that a product that can't be saved after all leaves no trace in the totals.
  const own: Found = { added: 0, updated: 0, kept: 0, uncounted: [], skipped: [] };
  const skip = (message: string) => own.skipped.push({ name: product.name, message });

  const times = new Map<string, number>();
  for (const { sku } of product.variants) times.set(sku.toLowerCase(), (times.get(sku.toLowerCase()) ?? 0) + 1);
  for (const [sku, n] of times) {
    const some = n === 1 && product.variants.length === 1 ? "It has" : n === 1 ? "One variation has" : `${n} variations have`;
    if (!sku) skip(`${some} no SKU in the shop, so orders couldn't be matched.`);
    else if (n > 1) skip(`${n} variations share the SKU ${product.variants.find((v) => v.sku.toLowerCase() === sku)!.sku}. Give each its own in the shop.`);
  }
  const usable = product.variants.filter((v) => v.sku && times.get(v.sku.toLowerCase()) === 1);

  const here = usable.length
    ? await tx.$queryRaw<{ id: string }[]>`
        select id from variants
        where marketplace_id = ${marketplace.id} and lower(sku) in (${Prisma.join(usable.map((v) => v.sku.toLowerCase()))})
      `
    : [];
  const known = await tx.variant.findMany({ where: { id: { in: here.map((v) => v.id) } }, include: { product: true } });
  const bySku = new Map(known.map((v) => [v.sku.toLowerCase(), v]));

  const fresh = [];
  for (const variant of usable) {
    const { sku, barcode, options, price, cost, stock } = variant;
    const match = bySku.get(sku.toLowerCase());
    const priceCents = price === undefined ? undefined : Math.round(price * 100);
    // Below zero when the shop sells more than it has.
    const units = stock === undefined ? undefined : Math.max(0, Math.floor(stock) + (onTheWay.get(sku.toLowerCase()) ?? 0));
    if (!match) {
      if (priceCents === undefined) skip(`${sku} has no price in the shop.`);
      else fresh.push({ sku, barcode: barcode.slice(0, 200), options, priceCents, costCents: cost === undefined ? null : Math.round(cost * 100), currency, stock: units ?? 0, uncounted: units === undefined });
      continue;
    }
    const repriced = priceCents !== undefined && (match.priceCents !== priceCents || match.currency !== currency);
    const recounted = units !== undefined && match.stock !== units;
    if (!update || !(repriced || recounted)) {
      own.kept++;
      continue;
    }
    // A cost is in the same currency as the price, so it can't outlive a change of it.
    const costCents = match.currency === currency ? undefined : null;
    if (repriced) await tx.variant.update({ where: { id: match.id }, data: { priceCents, currency, costCents } });
    if (recounted) {
      await changeStock(tx, match.id, { delta: units - match.stock, reason: "correction", note: `Set to ${from}'s stock` });
    }
    own.updated++;
  }

  if (fresh.length) {
    const checked = productCreate.safeParse({
      name: product.name.slice(0, 200),
      description: product.description.slice(0, 5000),
      brand: product.brand.slice(0, 200),
      category: product.category.slice(0, 200),
      status: product.status,
      images: product.images.filter((src) => URL.canParse(src) && src.length <= 2000).slice(0, 8),
      optionNames: product.optionNames,
      // The shop doesn't say how a color looks, so it shows by name until someone picks one.
      colorOption: product.optionNames.find((name) => /^colou?rs?$/i.test(name)) ?? null,
      variants: fresh.map(({ uncounted: _, ...v }) => v),
    });
    if (!checked.success) throw new HttpError(400, checked.error.issues[0]!.message);
    const { variants, ...fields } = checked.data;
    // New variations of a product that is already here join it.
    const parent = known[0]?.product ?? (await tx.product.create({ data: { ...fields, marketplaceId: marketplace.id } }));
    await insertVariants(tx, parent, variants);
    own.added += fresh.length;
    own.uncounted.push(...fresh.flatMap((v) => (v.uncounted ? [v.sku] : [])));
  }

  found.added += own.added;
  found.updated += own.updated;
  found.kept += own.kept;
  found.uncounted.push(...own.uncounted);
  found.skipped.push(...own.skipped);
}
