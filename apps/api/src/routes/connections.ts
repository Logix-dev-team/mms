import { asc, eq, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { workspaceOf } from "../access.ts";
import { amazonKeys, storeIds, stores } from "../amazon/client.ts";
import { rehearse, syncMarketplace, type Services } from "../amazon/sync.ts";
import type { Db, Tx } from "../db/index.ts";
import { connections, importProblems, marketplaces } from "../db/schema.ts";
import { conflict, notFound } from "../errors.ts";
import { idParams } from "../schemas.ts";

const connect = amazonKeys.extend({ store: z.enum(storeIds, "Choose the Amazon store.") }).strict();

/** Connects a marketplace to the seller's account on Amazon. */
export const connectionRoutes =
  (db: Db, services: Services): FastifyPluginAsyncZod =>
  async (app) => {
    const access = "marketplaces.manage" as const;

    const read = async (marketplaceId: string) => {
      // The keys never leave the server again.
      const [connection] = await db
        .select({
          store: connections.store,
          importFrom: connections.importFrom,
          checkedAt: connections.checkedAt,
          error: connections.error,
        })
        .from(connections)
        .where(eq(connections.marketplaceId, marketplaceId));
      const problems = await db
        .select({ reference: importProblems.reference, message: importProblems.message })
        .from(importProblems)
        .where(eq(importProblems.marketplaceId, marketplaceId))
        .orderBy(asc(importProblems.createdAt))
        .limit(50);
      return { connection: connection ?? null, problems };
    };

    /** Asks for orders once, so that a wrong key, store or role shows up now and not later. */
    const check = async ({ store, ...keys }: z.infer<typeof connect>) => {
      await (await services.amazon.signIn(keys, store)).ordersSince(new Date(Date.now() - 5 * 60_000));
    };
    const save = async (tx: Db | Tx, marketplaceId: string, { store, ...keys }: z.infer<typeof connect>) => {
      const now = new Date();
      const secret = services.vault.lock(JSON.stringify(keys), marketplaceId);
      const same = sql`${connections.store} = ${store}`;
      await tx
        .insert(connections)
        .values({ marketplaceId, store, secret, importFrom: now, syncedUntil: now })
        .onConflictDoUpdate({
          target: connections.marketplaceId,
          // New keys for the same store carry on where the old ones stopped.
          set: {
            store,
            secret,
            error: "",
            importFrom: sql`case when ${same} then ${connections.importFrom} else now() end`,
            syncedUntil: sql`case when ${same} then ${connections.syncedUntil} else now() end`,
          },
        });
    };

    /** Tries sandbox keys with Amazon's example orders. Neither the keys nor the orders are kept. */
    app.post("/integrations/amazon/sandbox", { config: { access }, schema: { body: connect } }, async (req) => {
      const { store, ...keys } = req.body;
      const { orders, missed } = await (await services.amazon.signIn(keys, store)).exampleOrders();
      return { ...(await rehearse(db, workspaceOf(req).id, store, orders)), missed };
    });

    /** Connects a store that has no marketplace here yet, and adds one for it. */
    app.post("/integrations/amazon", { config: { access }, schema: { body: connect } }, async (req, reply) => {
      await check(req.body);
      const { name, currency } = stores[req.body.store];
      const id = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(marketplaces)
          .values({ workspaceId: workspaceOf(req).id, name, channel: "amazon", currency })
          .returning({ id: marketplaces.id });
        await save(tx, created!.id, req.body);
        return created!.id;
      });
      return reply.code(201).send({ id });
    });

    app.get("/marketplaces/:id/connection", { config: { access }, schema: { params: idParams } }, (req) => read(req.params.id));

    app.put("/marketplaces/:id/connection", { config: { access }, schema: { params: idParams, body: connect } }, async (req) => {
      const { id } = req.params;
      const [marketplace] = await db.select().from(marketplaces).where(eq(marketplaces.id, id));
      if (!marketplace) throw notFound("Marketplace");
      if (marketplace.channel !== "amazon") throw conflict("Only an Amazon marketplace can be connected to Amazon.");
      await check(req.body);
      await save(db, id, req.body);
      return read(id);
    });

    app.post("/marketplaces/:id/connection/sync", { config: { access }, schema: { params: idParams } }, async (req) => {
      if (!(await read(req.params.id)).connection) throw notFound("Connection");
      if (!(await syncMarketplace(db, services, req.params.id))) throw conflict("Amazon is already being checked. Try again in a moment.");
      return read(req.params.id);
    });

    /** Forgets the keys. Orders already brought in stay. */
    app.delete("/marketplaces/:id/connection", { config: { access }, schema: { params: idParams } }, async (req, reply) => {
      await db.transaction(async (tx) => {
        await tx.delete(importProblems).where(eq(importProblems.marketplaceId, req.params.id));
        const rows = await tx.delete(connections).where(eq(connections.marketplaceId, req.params.id)).returning();
        if (!rows.length) throw notFound("Connection");
      });
      return reply.code(204).send();
    });
  };
