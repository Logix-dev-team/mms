import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { Db, Tx } from "../db/index.ts";
import { connections, importProblems, marketplaces, orders, products, variants } from "../db/schema.ts";
import { HttpError } from "../errors.ts";
import { placeOrder, putBack } from "../orders.ts";
import type { Vault } from "../secrets.ts";
import { AmazonError, amazonKeys, orderNumber, readOrder, stores, type Amazon, type AmazonOrder, type Store } from "./client.ts";

export type Services = { amazon: Amazon; vault: Vault };
type Marketplace = typeof marketplaces.$inferSelect;

const MINUTE = 60_000;
/** Two stores of one account share Amazon's limit of about one search every three minutes. */
const EVERY = 10 * MINUTE;
/** Amazon's search doesn't cover the last two minutes. */
const DELAY = 3 * MINUTE;
const RETRIES = 20;

const ago = (ms: number) => new Date(Date.now() - ms);

/** Brings every connection up to date that hasn't been for a while. */
export async function syncDue(db: Db, services: Services) {
  const due = await db
    .select({ id: connections.marketplaceId })
    .from(connections)
    .where(or(isNull(connections.checkedAt), lt(connections.checkedAt, ago(EVERY))))
    .orderBy(asc(connections.checkedAt));
  for (const { id } of due) await syncMarketplace(db, services, id);
}

/** Brings in what changed on Amazon. False when that is already being done. What goes wrong is kept, to show. */
export async function syncMarketplace(db: Db, { amazon, vault }: Services, marketplaceId: string) {
  // One at a time, unless the last one was cut off.
  const [connection] = await db
    .update(connections)
    .set({ syncingSince: new Date() })
    .where(
      and(
        eq(connections.marketplaceId, marketplaceId),
        or(isNull(connections.syncingSince), lt(connections.syncingSince, ago(15 * MINUTE))),
      ),
    )
    .returning();
  if (!connection) return false;

  let error = "";
  let syncedUntil = connection.syncedUntil;
  try {
    const [marketplace] = await db.select().from(marketplaces).where(eq(marketplaces.id, marketplaceId));
    const account = await amazon.signIn(openKeys(vault, connection), connection.store as Store);
    const started = Date.now();
    const since = new Date(Math.min(connection.syncedUntil.getTime(), started - DELAY));
    const seen = new Set<string>();
    let page: string | undefined;
    let until: Date | undefined;
    do {
      const found = await account.ordersSince(since, page);
      for (const data of found.orders) {
        const id = await importOrder(db, marketplace!, connection, data);
        if (id) seen.add(id);
      }
      until ??= found.lastUpdatedBefore;
      page = found.pagination?.nextToken;
    } while (page);
    // Only now, so that after a failure the same orders are looked at again. Those already here are left alone.
    syncedUntil = until ?? new Date(started - DELAY);

    const waiting = await db
      .select()
      .from(importProblems)
      .where(eq(importProblems.marketplaceId, marketplaceId))
      .orderBy(asc(importProblems.triedAt))
      .limit(RETRIES);
    for (const { reference } of waiting) {
      if (!seen.has(reference)) await importOrder(db, marketplace!, connection, await account.order(reference));
    }
  } catch (e) {
    error = e instanceof AmazonError ? e.message : "Something went wrong while reading Amazon's orders. It will be tried again.";
    if (!(e instanceof AmazonError)) console.error("Amazon sync failed:", e);
  }
  await db
    .update(connections)
    .set({ syncingSince: null, checkedAt: new Date(), syncedUntil, error })
    .where(eq(connections.marketplaceId, marketplaceId));
  return true;
}

function openKeys(vault: Vault, { secret, marketplaceId }: typeof connections.$inferSelect) {
  try {
    return amazonKeys.parse(JSON.parse(vault.open(secret, marketplaceId)));
  } catch {
    throw new AmazonError("The saved keys can't be read, as the server's own key has changed. Enter them again.");
  }
}

/** Adds one order or moves it along, and notes why when that isn't possible. Returns its Amazon number. */
async function importOrder(db: Db, marketplace: Marketplace, connection: typeof connections.$inferSelect, data: unknown) {
  const reference = orderNumber(data);
  if (!reference) {
    console.error("Amazon sent an order without a number.");
    return;
  }
  const parsed = readOrder(data);
  let message: string;
  try {
    if (!parsed.success) throw stopped("Amazon sent this order in a form Stoklix can't read. Add it by hand.");
    await db.transaction(async (tx) => {
      await applyOrder(tx, marketplace, connection, parsed.data);
      await tx
        .delete(importProblems)
        .where(and(eq(importProblems.marketplaceId, marketplace.id), eq(importProblems.reference, reference)));
    });
    return reference;
  } catch (e) {
    // One odd order mustn't hold up the rest. If the database is the trouble, noting this fails too and ends the check.
    if (!(e instanceof HttpError)) console.error("An Amazon order couldn't be saved:", e);
    message = e instanceof HttpError ? e.message : "This order couldn't be saved. The server's log says why.";
  }
  await db
    .insert(importProblems)
    .values({ marketplaceId: marketplace.id, reference, message })
    .onConflictDoUpdate({
      target: [importProblems.marketplaceId, importProblems.reference],
      set: { message, triedAt: new Date() },
    });
  return reference;
}

const stopped = (message: string) => new HttpError(409, message);

async function applyOrder(
  tx: Tx,
  marketplace: Marketplace,
  { store, importFrom }: Pick<typeof connections.$inferSelect, "store" | "importFrom">,
  order: AmazonOrder,
) {
  const status = order.fulfillment?.fulfillmentStatus;
  const packages = order.packages ?? [];
  const delivered = packages.length > 0 && packages.every((p) => p.packageStatus?.status === "DELIVERED");
  const reached = status === "SHIPPED" ? (delivered ? "delivered" : "shipped") : "new";
  const trackingNumber = [...new Set(packages.flatMap((p) => p.trackingNumber ?? []))].join(", ").slice(0, 200);

  const [known] = await tx
    .select()
    .from(orders)
    .where(and(eq(orders.marketplaceId, marketplace.id), sql`lower(${orders.reference}) = ${order.orderId.toLowerCase()}`))
    .for("update");
  if (known) {
    if (status === "CANCELLED" && known.status === "new") {
      await putBack(tx, known, "cancelled");
      await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, known.id));
      return;
    }
    // Only ever forwards, so that what someone changed here isn't undone.
    const steps = ["new", "shipped", "delivered"];
    const ahead = steps.includes(known.status) && steps.indexOf(reached) > steps.indexOf(known.status);
    if (ahead || (trackingNumber && !known.trackingNumber)) {
      await tx
        .update(orders)
        .set({ status: ahead ? reached : known.status, trackingNumber: known.trackingNumber || trackingNumber })
        .where(eq(orders.id, known.id));
    }
    return;
  }

  // Earlier orders are already reflected in the stock that was counted here. Unpaid ones come once they are paid.
  if (order.createdTime < importFrom) return;
  if (!["UNSHIPPED", "PARTIALLY_SHIPPED", "SHIPPED"].includes(status ?? "")) return;

  const wanted = order.orderItems.filter((i) => i.quantityOrdered > 0);
  if (!wanted.length) return;
  const skus = wanted.map((i) => i.product.sellerSku?.trim().toLowerCase() ?? "");
  const found = await tx
    .select({ variant: variants, product: products })
    .from(variants)
    .innerJoin(products, eq(products.id, variants.productId))
    .where(and(eq(variants.marketplaceId, marketplace.id), inArray(sql`lower(${variants.sku})`, skus)));
  const free = order.associatedOrders?.some((o) => o.associationType === "REPLACEMENT_ORIGINAL_ID");
  const lines = wanted.map(({ quantityOrdered, product }, i) => {
    const match = found.find((f) => f.variant.sku.toLowerCase() === skus[i]);
    if (!match) throw stopped(`No product in ${marketplace.name} has the SKU ${product.sellerSku || "(none given)"}. Add one that does.`);
    const price = product.price?.unitPrice;
    if (!price && !free) throw stopped(`Amazon hasn't given a price for ${match.variant.sku} yet.`);
    if (price && price.currencyCode !== match.variant.currency) {
      throw stopped(`${match.variant.sku} was sold in ${price.currencyCode}, but is priced in ${match.variant.currency} here.`);
    }
    return { ...match, quantity: quantityOrdered, priceCents: Math.round((price?.amount ?? 0) * 100) };
  });
  const address = order.recipient?.deliveryAddress;
  await placeOrder(
    tx,
    marketplace,
    {
      reference: order.orderId,
      status: reached,
      createdAt: order.createdTime,
      country: address?.countryCode?.match(/^[A-Z]{2}$/)?.[0] ?? stores[store as Store].country,
      city: address?.city?.slice(0, 200) ?? "",
      trackingNumber,
    },
    lines,
  );
}

/**
 * Puts Amazon's example orders through the real import, in a marketplace with products made for it, then adds one
 * more and cancels it. All of it is undone before anyone else can see it.
 */
export async function rehearse(db: Db, workspaceId: string, store: Store, examples: unknown[]) {
  const read = examples.map((data) => readOrder(data));
  const list = read.flatMap((r) => (r.success ? [r.data] : []));
  if (!list.length || list.length < read.length) throw new AmazonError("Amazon's example orders came in a form Stoklix can't read.");

  const undo = new Error("undo");
  let result: { orders: { reference: string; status: string; units: number }[]; stock: [number, number, number, number] } | undefined;
  try {
    await db.transaction(async (tx) => {
      const [place] = await tx
        .insert(marketplaces)
        .values({ workspaceId, name: "Sandbox test", channel: "amazon", currency: "USD" })
        .returning();
      const marketplace = place!;
      const items = new Map(list.flatMap((o) => o.orderItems).map((i) => [i.product.sellerSku?.trim().toLowerCase(), i.product]));
      for (const [sku, product] of items) {
        if (!sku) continue;
        const [made] = await tx.insert(products).values({ marketplaceId: marketplace.id, name: sku }).returning();
        await tx.insert(variants).values({
          productId: made!.id,
          marketplaceId: marketplace.id,
          sku,
          priceCents: 100,
          currency: product.price?.unitPrice?.currencyCode ?? "USD",
          stock: 10,
        });
      }
      const units = async () => {
        const [row] = await tx
          .select({ units: sql`coalesce(sum(${variants.stock}), 0)`.mapWith(Number) })
          .from(variants)
          .where(eq(variants.marketplaceId, marketplace.id));
        return row!.units;
      };
      const rules = { store, importFrom: new Date(0) };
      const before = await units();
      for (const order of list) await applyOrder(tx, marketplace, rules, order);
      const after = await units();
      const added = await tx.select().from(orders).where(eq(orders.marketplaceId, marketplace.id));
      const extra = { ...list[0]!, orderId: "cancelled" };
      await applyOrder(tx, marketplace, rules, { ...extra, fulfillment: { fulfillmentStatus: "UNSHIPPED" } });
      const during = await units();
      await applyOrder(tx, marketplace, rules, { ...extra, fulfillment: { fulfillmentStatus: "CANCELLED" } });
      result = {
        orders: added.map(({ reference, status }) => ({
          reference,
          status,
          units: list.find((o) => o.orderId === reference)!.orderItems.reduce((n, i) => n + i.quantityOrdered, 0),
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
