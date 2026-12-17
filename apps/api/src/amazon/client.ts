import { z } from "zod";
import { HttpError } from "../errors.ts";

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
/** Readable even when the rest of an order isn't. */
export const orderNumber = (data: unknown) => z.object({ orderId: z.string().min(1) }).safeParse(data).data?.orderId;
export const readOrder = (data: unknown) => amazonOrder.safeParse(data);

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

/** Something Amazon said no to, in words for the person who connected it. */
export class AmazonError extends HttpError {
  constructor(message: string) {
    super(400, message);
  }
}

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
      throw new AmazonError("Amazon couldn't be reached. It will be tried again.");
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
        throw new AmazonError("Amazon doesn't accept this refresh token. Make a new one and connect again.");
      }
      if (body.error === "invalid_client" || body.error === "unauthorized_client") {
        throw new AmazonError("Amazon doesn't accept this client ID and secret. Copy both again from Develop Apps.");
      }
      throw new AmazonError(`Amazon's sign-in didn't work (${res.status}). It will be tried again.`);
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
        throw new AmazonError(`Amazon accepted the keys, but its sandbox answered with error ${answer.status}. ${why}`.trim());
      }
      if (answer.status === 403) {
        throw new AmazonError(
          "Amazon refused access to this account's orders. The app has to be a production app, not a sandbox one, with the role Inventory and Order Tracking. The store has to be one this account sells in. After adding a role, make a new refresh token.",
        );
      }
      if (answer.status === 429) throw new AmazonError("Amazon asked us to slow down. It will be tried again.");
      throw new AmazonError(`Amazon answered with an error (${answer.status}). It will be tried again.`);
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
          if (!(e instanceof AmazonError)) throw e;
          return { orders, missed: e.message };
        }
      },
    };
  }
  return { signIn };
}
export type Amazon = ReturnType<typeof createAmazon>;
