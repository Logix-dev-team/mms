import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { can, workspaceOf } from "../access.ts";
import { amazonKeys, readOrder, storeIds } from "../amazon.ts";
import { importProducts } from "../catalog.ts";
import type { Db, Tx } from "../db/index.ts";
import { conflict, HttpError, notFound } from "../errors.ts";
import { noonKeys, noonStoreIds } from "../noon.ts";
import { idParams } from "../schemas.ts";
import { shopifyAddress, shopifyKeys } from "../shopify.ts";
import { rehearse, syncMarketplace, withOrders, type Services, type Source } from "../sync.ts";
import { websiteAddress, websiteKeys } from "../website.ts";
import { shopAddress, wooKeys } from "../woocommerce.ts";

const amazonConnect = amazonKeys.extend({ store: z.enum(storeIds, "Choose the Amazon store.") });
/** What each kind of store needs to be connected. */
const connect = z.discriminatedUnion("channel", [
  amazonConnect.extend({ channel: z.literal("amazon") }).strict(),
  wooKeys.extend({ channel: z.literal("wordpress"), store: shopAddress }).strict(),
  shopifyKeys.extend({ channel: z.literal("shopify"), store: shopifyAddress }).strict(),
  noonKeys.extend({ channel: z.literal("noon"), store: z.enum(noonStoreIds, "Choose the Noon store.") }).strict(),
  websiteKeys.extend({ channel: z.literal("website"), store: websiteAddress }).strict(),
]);
type Connect = z.infer<typeof connect>;
const productImport = z.strictObject({ after: z.string().max(1000).optional(), update: z.boolean(),
  /** Which to look for, in a store that can't list its products. */
  skus: z.array(z.string().trim().min(1).max(80, "A SKU can have up to 80 characters.")).max(5000, "Import up to 5,000 SKUs at once.").optional(),
});

/** Connects marketplaces to the stores their orders come from. */
export const connectionRoutes =
  (db: Db, services: Services): FastifyPluginAsyncZod =>
  async (app) => {
    const access = "marketplaces.manage" as const;

    const read = async (marketplaceId: string) => {
      // The keys never leave the server again.
      const connection = await db.connection.findUnique({
        where: { marketplaceId },
        select: { store: true, importFrom: true, checkedAt: true, error: true },
      });
      const problems = await db.importProblem.findMany({
        where: { marketplaceId },
        select: { reference: true, message: true },
        orderBy: { createdAt: "asc" },
        take: 50,
      });
      return { connection, problems };
    };

    /** So that a wrong key or address shows up now and not later. */
    const check = ({ channel, store, ...keys }: Connect) => (services.sources[channel] as Source<unknown>).check(keys, store);
    const save = async (tx: Tx, marketplaceId: string, { channel: _, store, ...keys }: Connect) => {
      const secret = services.vault.lock(JSON.stringify(keys), marketplaceId);
      // New keys for the same store carry on where the old ones stopped.
      await tx.$executeRaw`
        insert into connections as c (marketplace_id, store, secret, import_from, synced_until)
        values (${marketplaceId}, ${store}, ${secret}, now(), now())
        on conflict (marketplace_id) do update set
          store = excluded.store,
          secret = excluded.secret,
          error = '',
          import_from = case when c.store = excluded.store then c.import_from else now() end,
          synced_until = case when c.store = excluded.store then c.synced_until else now() end
      `;
    };

    /** Tries sandbox keys with Amazon's example orders. Neither the keys nor the orders are kept. */
    app.post("/integrations/amazon/sandbox", { config: { access }, schema: { body: amazonConnect.strict() } }, async (req) => {
      const { store, ...keys } = req.body;
      const { orders, missed } = await (await services.sources.amazon.signIn(keys, store)).exampleOrders();
      return { ...(await rehearse(db, workspaceOf(req).id, orders.map((o) => readOrder(o)))), missed };
    });

    /** Connects a store that has no marketplace here yet, and adds one for it. */
    app.post("/integrations", { config: { access }, schema: { body: connect } }, async (req, reply) => {
      const workspace = workspaceOf(req);
      const { name, currency = workspace.currency } = await check(req.body);
      const id = await db.$transaction(async (tx) => {
        const created = await tx.marketplace.create({
          data: { workspaceId: workspace.id, name, channel: req.body.channel, currency },
        });
        await save(tx, created.id, req.body);
        return created.id;
      });
      return reply.code(201).send({ id });
    });

    app.get("/marketplaces/:id/connection", { config: { access }, schema: { params: idParams } }, (req) => read(req.params.id));

    app.put("/marketplaces/:id/connection", { config: { access }, schema: { params: idParams, body: connect } }, async (req) => {
      const { id } = req.params;
      const marketplace = await db.marketplace.findUnique({ where: { id } });
      if (!marketplace) throw notFound("Marketplace");
      if (marketplace.channel !== req.body.channel) throw conflict("This marketplace is for another kind of store.");
      await check(req.body);
      await save(db, id, req.body);
      return read(id);
    });

    app.post("/marketplaces/:id/connection/sync", { config: { access }, schema: { params: idParams } }, async (req) => {
      if (!(await read(req.params.id)).connection) throw notFound("Connection");
      const { channel } = await db.marketplace.findUniqueOrThrow({ where: { id: req.params.id } });
      if (!(withOrders as string[]).includes(channel)) throw conflict("Orders can't be brought in from this kind of store yet.");
      if (!(await syncMarketplace(db, services, req.params.id))) throw conflict("It is already being checked. Try again in a moment.");
      return read(req.params.id);
    });

    /** Adds one page of the store's products. Call it again with its `next` as `after` while there is one. */
    app.post(
      "/marketplaces/:id/connection/products",
      { config: { access }, schema: { params: idParams, body: productImport } },
      async (req) => {
        const { update } = req.body;
        if (!can(req, "products.manage") || (update && !can(req, "stock.manage"))) {
          throw new HttpError(403, "Your role doesn't allow this.");
        }
        const marketplace = await db.marketplace.findUnique({ where: { id: req.params.id }, include: { connection: true } });
        if (!marketplace?.connection) throw notFound("Connection");
        return importProducts(db, services, marketplace, req.body);
      },
    );

    /** Forgets the keys. Orders already brought in stay. */
    app.delete("/marketplaces/:id/connection", { config: { access }, schema: { params: idParams } }, async (req, reply) => {
      await db.$transaction(async (tx) => {
        const where = { marketplaceId: req.params.id };
        await tx.importProblem.deleteMany({ where });
        if (!(await tx.connection.deleteMany({ where })).count) throw notFound("Connection");
      });
      return reply.code(204).send();
    });
  };
