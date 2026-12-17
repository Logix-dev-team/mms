import { z } from "zod";
import { StoreError } from "./errors.ts";
import type { Read, Source } from "./sync.ts";

const regions = {
  na: "https://sellingpartnerapi-na.amazon.com",
  eu: "https://sellingpartnerapi-eu.amazon.com",
  fe: "https://sellingpartnerapi-fe.amazon.com",
};

/** Amazon's stores whose currency we support, by Amazon's own id for each. The name is for a new marketplace. */
export const stores = {
  A2VIGQ35RCS4UG: { country: "AE", region: "eu", name: "Amazon UAE", currency: "AED" },
  A17E79C6D8DWNP: { country: "SA", region: "eu", name: "Amazon Saudi Arabia", currency: "SAR" },
  ARBP9OOSHTCHU: { country: "EG", region: "eu", name: "Amazon Egypt", currency: "EGP" },
  A1F83G8C2ARO7P: { country: "GB", region: "eu", name: "Amazon UK", currency: "GBP" },
  A1PA6795UKMFR9: { country: "DE", region: "eu", name: "Amazon Germany", currency: "EUR" },
  A13V1IB3VIYZZH: { country: "FR", region: "eu", name: "Amazon France", currency: "EUR" },
  APJ6JRA9NG5V4: { country: "IT", region: "eu", name: "Amazon Italy", currency: "EUR" },
  A1RKKUPIHCS9HS: { country: "ES", region: "eu", name: "Amazon Spain", currency: "EUR" },
  A21TJRUUN4KGV: { country: "IN", region: "eu", name: "Amazon India", currency: "INR" },
  ATVPDKIKX0DER: { country: "US", region: "na", name: "Amazon US", currency: "USD" },
  A2EUQ1WTGCTBG2: { country: "CA", region: "na", name: "Amazon Canada", currency: "CAD" },
  A39IBJ37TRP1C6: { country: "AU", region: "fe", name: "Amazon Australia", currency: "AUD" },
  A19VAU5U5O7RUS: { country: "SG", region: "fe", name: "Amazon Singapore", currency: "SGD" },
} as const;
export type Store = keyof typeof stores;
export const storeIds = Object.keys(stores) as [Store, ...Store[]];

/** What we read of an order, from Orders API v2026-01-01. Buyers' names and addresses are left where they are. */
const amazonOrder = z.object({
  orderId: z.string().min(1),
  createdTime: z.coerce.date(),
  associatedOrders: z.array(z.object({ associationType: z.string().optional() })).optional(),
  recipient: z
    .object({ deliveryAddress: z.object({ city: z.string().optional(), countryCode: z.string().optional() }).optional() })
    .optional(),
  fulfillment: z.object({ fulfillmentStatus: z.string() }).optional(),
  orderItems: z.array(
    z.object({
      quantityOrdered: z.number().int(),
      product: z.object({
        title: z.string().optional(),
        sellerSku: z.string().optional(),
        price: z
          .object({ unitPrice: z.object({ amount: z.coerce.number().min(0).max(20_000_000), currencyCode: z.string() }).optional() })
          .optional(),
      }),
    }),
  ),
  packages: z
    .array(
      z.object({
        trackingNumber: z.string().optional(),
        packageStatus: z.object({ status: z.string() }).optional(),
      }),
    )
    .optional(),
});
export type AmazonOrder = z.infer<typeof amazonOrder>;

const ordersPage = z.object({
  // Each is checked on its own later, so that one odd order can't hold up the rest.
  orders: z.array(z.unknown()),
  pagination: z.object({ nextToken: z.string().optional() }).optional(),
  lastUpdatedBefore: z.coerce.date().optional(),
});
/** `country` is where the store is, for orders that don't say where they go. */
export function readOrder(data: unknown, country?: string): Read {
  // The number is readable even when the rest of an order isn't.
  const reference = z.object({ orderId: z.string().min(1) }).safeParse(data).data?.orderId;
  const parsed = amazonOrder.safeParse(data);
  if (!parsed.success) return { reference };
  const order = parsed.data;
  const packages = order.packages ?? [];
  const delivered = packages.length > 0 && packages.every((p) => p.packageStatus?.status === "DELIVERED");
  const free = order.associatedOrders?.some((o) => o.associationType === "REPLACEMENT_ORIGINAL_ID");
  const address = order.recipient?.deliveryAddress;
  const statuses: Record<string, "new" | "shipped" | "delivered" | "cancelled"> = {
    UNSHIPPED: "new",
    PARTIALLY_SHIPPED: "new",
    SHIPPED: delivered ? "delivered" : "shipped",
    CANCELLED: "cancelled",
  };
  return {
    reference,
    order: {
      reference: order.orderId,
      placedAt: order.createdTime,
      status: statuses[order.fulfillment?.fulfillmentStatus ?? ""] ?? "waiting",
      trackingNumber: [...new Set(packages.flatMap((p) => p.trackingNumber ?? []))].join(", "),
      country: address?.countryCode ?? country,
      city: address?.city,
      items: order.orderItems.map(({ quantityOrdered, product }) => {
        const price = product.price?.unitPrice;
        return {
          sku: product.sellerSku ?? "",
          title: product.title ?? "",
          quantity: quantityOrdered,
          price: price ? { amount: price.amount, currency: price.currencyCode } : free ? { amount: 0 } : undefined,
        };
      }),
    },
  };
}

const errorsSaid = z.object({ errors: z.array(z.object({ message: z.string(), details: z.string().optional() })) });

const included = "RECIPIENT,FULFILLMENT,PACKAGES";

const most = "BUYER,RECIPIENT,PROCEEDS,EXPENSE,PROMOTION,CANCELLATION,FULFILLMENT,PACKAGES";
/** The sandbox only answers these exact questions, and each only in the region its store belongs to. */
const examples: Record<
  keyof typeof regions,
  { search: Record<string, string>; order?: { id: string; includedData: string } }
> = {
  eu: {
    search: {
      createdAfter: "2024-12-23T00:00:00Z",
      marketplaceIds: "A1F83G8C2ARO7P",
      includedData: most,
      paginationToken: "9ZhB4RmVyc2lvbiAxLjAgb2YgdGhl",
    },
    order: { id: "028-1234567-8901234", includedData: "BUYER,RECIPIENT,PROCEEDS,FULFILLMENT,TAX" },
  },
  na: {
    search: {
      createdAfter: "2024-12-20T00:00:00Z",
      marketplaceIds: "A2Q3Y263D00KWC",
      includedData: "BUYER,RECIPIENT,PROCEEDS,FULFILLMENT,TAX,PAYMENT",
    },
    order: { id: "114-9876543-1234567", includedData: "RECIPIENT,PROCEEDS,FULFILLMENT" },
  },
  fe: { search: { createdAfter: "2024-12-25T00:00:00Z", marketplaceIds: "A1VC38T7YXB528", includedData: most } },
};

/** A seller's own app on Amazon, and the token that lets it into their account. */
export const amazonKeys = z.object({
  clientId: z.string().trim().min(1, "Enter the client ID.").max(400),
  clientSecret: z.string().trim().min(1, "Enter the client secret.").max(400),
  refreshToken: z.string().trim().min(20, "Paste the whole refresh token.").max(4000),
});
export type AmazonKeys = z.infer<typeof amazonKeys>;

/** Talks to Amazon's Selling Partner API. Tests pass their own `fetch`. */
export function createAmazon(send: typeof fetch = fetch) {
  const call = async (url: string, init?: RequestInit) => {
    try {
      return await send(url, { ...init, signal: AbortSignal.timeout(30_000) });
    } catch {
      throw new StoreError("Amazon couldn't be reached. It will be tried again.");
    }
  };

  /** Opens a seller's account for about an hour. */
  async function signIn({ clientId, clientSecret, refreshToken }: AmazonKeys, store: Store) {
    const res = await call("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
    if (!res.ok || !body.access_token) {
      if (body.error === "invalid_grant") {
        throw new StoreError("Amazon doesn't accept this refresh token. Make a new one and connect again.");
      }
      if (body.error === "invalid_client" || body.error === "unauthorized_client") {
        throw new StoreError("Amazon doesn't accept this client ID and secret. Copy both again from Develop Apps.");
      }
      throw new StoreError(`Amazon's sign-in didn't work (${res.status}). It will be tried again.`);
    }

    const get = async (path: string, sandbox = false) => {
      const server = regions[stores[store].region];
      const answer = await call((sandbox ? server.replace("https://", "https://sandbox.") : server) + path, {
        headers: {
          "x-amz-access-token": body.access_token!,
          "x-amz-date": new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""),
          "user-agent": "Stoklix/1.0 (Language=TypeScript)",
        },
      });
      if (answer.ok) return (await answer.json()) as unknown;
      if (sandbox) {
        const said = errorsSaid.safeParse(await answer.json().catch(() => undefined)).data?.errors[0];
        const why = [said?.message, said?.details].filter(Boolean).join(" ").slice(0, 400);
        throw new StoreError(`Amazon accepted the keys, but its sandbox answered with error ${answer.status}. ${why}`.trim());
      }
      if (answer.status === 403) {
        throw new StoreError(
          "Amazon refused access to this account's orders. The app has to be a production app, not a sandbox one, with the role Inventory and Order Tracking. The store has to be one this account sells in. After adding a role, make a new refresh token.",
        );
      }
      if (answer.status === 429) throw new StoreError("Amazon asked us to slow down. It will be tried again.");
      throw new StoreError(`Amazon answered with an error (${answer.status}). It will be tried again.`);
    };

    return {
      /** Orders changed since a time, up to 100 at once. The limit is about one call every three minutes. */
      async ordersSince(since: Date, page?: string) {
        const query = new URLSearchParams({
          lastUpdatedAfter: since.toISOString(),
          marketplaceIds: store,
          includedData: included,
          ...(page && { paginationToken: page }),
        });
        return ordersPage.parse(await get(`/orders/2026-01-01/orders?${query}`));
      },
      async order(id: string) {
        const answer = await get(`/orders/2026-01-01/orders/${encodeURIComponent(id)}?includedData=${included}`);
        return z.object({ order: z.unknown() }).parse(answer).order;
      },
      /** Amazon's made-up orders, and why one couldn't be read by its number, if so. */
      async exampleOrders() {
        const { search, order } = examples[stores[store].region];
        const { orders } = ordersPage.parse(await get(`/orders/2026-01-01/orders?${new URLSearchParams(search)}`, true));
        if (!order) return { orders, missed: "" };
        try {
          const answer = await get(`/orders/2026-01-01/orders/${order.id}?includedData=${order.includedData}`, true);
          return { orders: [...orders, z.object({ order: z.unknown() }).parse(answer).order], missed: "" };
        } catch (e) {
          // The search is what matters most, so the trial goes on with what it found.
          if (!(e instanceof StoreError)) throw e;
          return { orders, missed: e.message };
        }
      },
    };
  }

  return {
    name: "Amazon",
    signIn,
    async check(keys, store) {
      // Asks for orders once, so that a wrong key, store or role shows up now and not later.
      await (await signIn(keys, store as Store)).ordersSince(new Date(Date.now() - 5 * 60_000));
      return stores[store as Store];
    },
    async open(keys, store) {
      const account = await signIn(keys, store as Store);
      const { country } = stores[store as Store];
      return {
        async *changes(since) {
          let page: string | undefined;
          do {
            const found = await account.ordersSince(since, page);
            yield { orders: found.orders.map((o) => readOrder(o, country)), until: found.lastUpdatedBefore };
            page = found.pagination?.nextToken;
          } while (page);
        },
        order: async (reference) => readOrder(await account.order(reference), country),
      };
    },
  } satisfies Source<AmazonKeys> & { signIn: typeof signIn };
}
export type Amazon = ReturnType<typeof createAmazon>;
