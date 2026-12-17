import { createHash, createPrivateKey, randomUUID, sign } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { StoreError } from "./errors.ts";
import type { Source, StoreProduct } from "./sync.ts";

const SERVER = "https://noon-api-gateway.noon.partners";

/** Noon's stores, by its own code for each. The name is for a new marketplace. */
export const noonStores = {
  ae: { name: "Noon UAE", currency: "AED" },
  sa: { name: "Noon Saudi Arabia", currency: "SAR" },
  eg: { name: "Noon Egypt", currency: "EGP" },
} as const;
export type NoonStore = keyof typeof noonStores;
export const noonStoreIds = Object.keys(noonStores) as [NoonStore, ...NoonStore[]];

const keyFile = z.object({ key_id: z.string().min(1), private_key: z.string().min(1), project_code: z.string().min(1) });
/** The file Noon gives once for a service account, as text. Only what signing in takes is kept. */
export const noonKeys = z.object({
  keyFile: z
    .string()
    .max(20_000, "This isn't a key file from Noon.")
    .transform((text, ctx) => {
      const { data } = keyFile.safeParse(tryJson(text));
      try {
        if (data && createPrivateKey(data.private_key).asymmetricKeyType === "rsa") return data;
      } catch {
        // Said below.
      }
      ctx.addIssue({ code: "custom", message: "This isn't a key file from Noon. Choose the .json file it downloaded for your service account." });
      return z.NEVER;
    }),
});
export type NoonKeys = z.output<typeof noonKeys>;

/** From Noon's Offer API, which can only be read. */
const product = z.object({
  title: z.string(),
  brand: z.string().nullish(),
  offers: z.array(
    z.object({
      country_code: z.string(),
      business_model: z.string(),
      price: z.object({ amount: z.number().min(0).max(20_000_000), currency: z.string() }).nullish(),
      is_active: z.boolean(),
      active_net_stock: z.number().int(),
    }),
  ),
});

/** Talks to Noon's API for sellers. Only ever reads. Tests pass their own `fetch`. */
export function createNoon(send: typeof fetch = fetch, pause: (ms: number) => Promise<unknown> = wait) {
  /** Cookies by a fingerprint of the key, so that no secret lies around. Noon's last a month. */
  const sessions = new Map<string, { cookie: string; until: number }>();
  const fingerprint = ({ keyFile: k }: NoonKeys) => createHash("sha256").update(JSON.stringify([k.key_id, k.private_key, k.project_code])).digest("hex");

  const call = async (path: string, init: RequestInit) => {
    for (let tries = 1; ; tries++) {
      let res: Response;
      try {
        res = await send(SERVER + path, {
          ...init,
          // A forward could lead elsewhere with the keys.
          redirect: "manual",
          headers: { accept: "application/json", "user-agent": "Stoklix/1.0", ...init.headers },
          signal: AbortSignal.timeout(30_000),
        });
      } catch {
        throw new StoreError("Noon couldn't be reached. Try again in a moment.");
      }
      if (res.status !== 429) return res;
      if (tries >= 4) throw new StoreError("Noon asked us to slow down. Try again in a minute.");
      await pause(2 ** tries * 1000);
    }
  };

  async function signIn(keys: NoonKeys) {
    const { key_id, private_key, project_code } = keys.keyFile;
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const claims = `${part({ alg: "RS256", typ: "JWT" })}.${part({ sub: key_id, iat: Math.floor(Date.now() / 1000), jti: randomUUID() })}`;
    const token = `${claims}.${sign("RSA-SHA256", Buffer.from(claims), private_key).toString("base64url")}`;
    const res = await call("/identity/public/v1/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, default_project_code: project_code }),
    });
    if (res.status >= 500) throw new StoreError(`Noon answered with an error (${res.status}). Try again in a moment.`);
    const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    if (!res.ok || !cookie) {
      throw new StoreError(`Noon doesn't accept this key file (${res.status}). Check in Noon that the key is still active, or make a new one.`);
    }
    sessions.set(fingerprint(keys), { cookie, until: Date.now() + 24 * 60 * 60_000 });
    return cookie;
  }

  /** Undefined when Noon doesn't know the SKU. */
  async function offersOf(keys: NoonKeys, sku: string): Promise<unknown> {
    const ask = (cookie: string) => call(`/offer/v1/product/${encodeURIComponent(sku)}`, { headers: { cookie } });
    const kept = sessions.get(fingerprint(keys));
    let res = await ask(kept && kept.until > Date.now() ? kept.cookie : await signIn(keys));
    // A session can end early, such as when the key's rights change.
    if (res.status === 401) res = await ask(await signIn(keys));
    if (res.ok) return res.json().catch(() => null);
    if (res.status === 404) return undefined;
    if (res.status === 401 || res.status === 403) {
      sessions.delete(fingerprint(keys));
      throw new StoreError("Noon doesn't let this key see your offers. Give its service account a role that may, in Noon under User & Access.");
    }
    throw new StoreError(`Noon answered with an error (${res.status}). Try again in a moment.`);
  }

  return {
    name: "Noon",
    async check(keys, store) {
      // Anew, and with a question, so that a wrong key or role shows up now. No seller has this SKU.
      await signIn(keys);
      await offersOf(keys, "stoklix-connection-check");
      return noonStores[store as NoonStore];
    },
    async open(keys, store) {
      const { name, currency } = noonStores[store as NoonStore];
      return {
        async lookUp(skus) {
          const products: StoreProduct[] = [];
          const skipped: { name: string; message: string }[] = [];
          const readOne = async (sku: string) => {
            const answer = await offersOf(keys, sku);
            const skip = (message: string) => void skipped.push({ name: sku, message });
            if (answer === undefined) return skip("Noon has no product with this SKU. Check it in Seller Lab.");
            const found = product.safeParse(answer).data;
            if (!found) return skip("Noon sent it in a form Stoklix can't read.");
            const offer = found.offers.find((o) => o.country_code.toLowerCase() === store && o.business_model === "noon");
            if (!offer) return skip(`It isn't offered on ${name}.`);
            const { price, is_active, active_net_stock: stock } = offer;
            products.push({
              name: found.title.trim() || sku,
              description: "",
              brand: found.brand?.trim() ?? "",
              category: "",
              status: is_active ? "active" : "draft",
              images: [],
              optionNames: [],
              variants: [
                {
                  sku,
                  barcode: "",
                  options: {},
                  price: price?.currency === currency ? price.amount : undefined,
                  // Noon doesn't say whether none means none for an offer that is switched off.
                  stock: is_active || stock > 0 ? stock : undefined,
                },
              ],
            });
          };
          // The first one alone, so that the others find a session.
          if (skus[0]) await readOne(skus[0]);
          for (let i = 1; i < skus.length; i += 5) await Promise.all(skus.slice(i, i + 5).map(readOne));
          return { products, skipped, currency };
        },
      };
    },
  } satisfies Source<NoonKeys>;
}
export type Noon = ReturnType<typeof createNoon>;

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
