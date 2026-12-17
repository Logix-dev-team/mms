import { generateKeyPairSync, verify } from "node:crypto";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import sandbox from "./amazon-sandbox.json" with { type: "json" };
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { buildApp } from "../src/app.ts";
import { createAmazon } from "../src/amazon.ts";
import { createVault, keyFrom } from "../src/secrets.ts";
import { isPublic, publicGet } from "../src/public-get.ts";
import { syncDue } from "../src/sync.ts";
import { createNoon } from "../src/noon.ts";
import { createShopify } from "../src/shopify.ts";
import { createWebsite } from "../src/website.ts";
import { createWooCommerce } from "../src/woocommerce.ts";
import { createDb, runMigrations } from "../src/db/index.ts";
import { timeZone } from "../src/time-zone.ts";

// Always a separate database: these tests make it anew.
const server = process.env.TEST_DATABASE_SERVER ?? "postgres://logix:logix@127.0.0.1:5462";
const testDatabase = `${server}/logix_test`;
const db = createDb(testDatabase);
const uploads = await mkdtemp(join(tmpdir(), "logix-uploads-"));

/** Stands in for Amazon. `refuse` is what its sign-in or orders say no with. */
const amazon = { orders: [] as any[], pageSize: 100, refuse: "", login: {} as object, calls: [] as URL[], auth: [] as (string | null)[] };
/** Stands in for a WooCommerce shop. `refuse` is an answer it gives to everything. */
const woo = { orders: [] as any[], products: [] as any[], currency: "USD", refuse: undefined as any, calls: [] as URL[], auth: "" };
/** Stands in for a Shopify store. `refuse` answers its sign-in, and `once` the next question. */
const shopify = {
  orders: [] as any[], products: [] as any[], currency: "USD", scope: "", refuse: undefined as any, once: [] as any[],
  asked: [] as { query: string; variables: any }[], logins: [] as object[], paused: [] as number[],
};
/** Stands in for Noon. It checks the signature as the real one would. */
const noonPair = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const noon = { offers: {} as Record<string, any>, once: [] as number[], logins: 0, calls: [] as string[], paused: [] as number[] };
/** Stands in for a website somebody made, following our instructions. `answer` is what it says to everything instead. */
const site = { orders: [] as any[], products: [] as any[], store: {} as any, size: 2, open: false, answer: undefined as any, calls: [] as URL[] };
const services = {
  vault: createVault("ab".repeat(32)),
  sources: {
  amazon: createAmazon(
    async (input, init) => {
      const url = new URL(String(input));
      const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
      if (url.hostname === "api.amazon.com") {
        amazon.login = Object.fromEntries(new URLSearchParams(String(init?.body)));
        return amazon.refuse === "invalid_grant" ? json({ error: "invalid_grant" }, 400) : json({ access_token: "access" });
      }
      amazon.calls.push(url);
      amazon.auth.push(new Headers(init?.headers).get("x-amz-access-token"));
      if (url.hostname.startsWith("sandbox.")) {
        // Like the real one, it only knows the exact questions in Amazon's definition of the API, and only in their region.
        const id = url.pathname.split("/orders/2026-01-01/orders/")[1];
        const asked = { ...(id && { orderId: id }), ...Object.fromEntries(url.searchParams) };
        const sorted = (o: object) => JSON.stringify(Object.entries(o).sort());
        const known = sandbox.find(({ request }) =>
          sorted(Object.fromEntries(Object.entries(request.parameters).map(([k, v]) => [k, String(v.value)]))) === sorted(asked),
        );
        const regions: Record<string, string> = { A1F83G8C2ARO7P: "eu", A2Q3Y263D00KWC: "na", A1VC38T7YXB528: "fe" };
        const store = url.searchParams.get("marketplaceIds");
        if (store && !url.hostname.includes(`-${regions[store]}.`)) {
          return json({ errors: [{ message: "Access to requested resource is denied.", details: "The marketplaces you provided are not valid for region." }] }, 403);
        }
        if (!known || amazon.refuse === "400" || (id && amazon.refuse === "number")) return json({ errors: [{ message: "Invalid Input" }] }, 400);
        return json(known.response);
      }
      if (amazon.refuse) return json({ errors: [] }, Number(amazon.refuse));
      const id = url.pathname.split("/orders/2026-01-01/orders/")[1];
      if (id) return json({ order: amazon.orders.find((o) => o.orderId === id) });
      const from = Number(url.searchParams.get("paginationToken") ?? 0);
      const next = from + amazon.pageSize;
      return json({
        orders: amazon.orders.slice(from, next),
        ...(next < amazon.orders.length && { pagination: { nextToken: String(next) } }),
      });
    },
  ),
  wordpress: createWooCommerce(async (address, headers) => {
      const url = new URL(address);
      woo.calls.push(url);
      woo.auth = Buffer.from(headers.authorization!.slice(6), "base64").toString();
      const json = (body: unknown, status = 200, headers = {}) => ({ status, headers, text: JSON.stringify(body) });
      if (woo.refuse) return woo.refuse;
      const path = url.pathname.split("/wp-json/wc/v3/")[1]!;
      if (path === "data/currencies/current") return json({ code: woo.currency, name: "", symbol: "" });
      const [size, page] = [Number(url.searchParams.get("per_page")), Number(url.searchParams.get("page") ?? 1)];
      const list = (rows: any[]) =>
        json(rows.slice((page - 1) * size, page * size), 200, { "x-wp-total": String(rows.length), "x-wp-totalpages": String(Math.ceil(rows.length / size)) });
      if (path === "products") return list(woo.products.map(({ rows, ...p }) => p));
      const parent = path.match(/^products\/(\d+)\/variations$/)?.[1];
      if (parent) return list(woo.products.find((p) => String(p.id) === parent).rows);
      const id = path.split("orders/")[1];
      if (id) {
        const order = woo.orders.find((o) => String(o.id) === id);
        return order ? json(order) : json({ code: "woocommerce_rest_shop_order_invalid_id", message: "Invalid ID." }, 404);
      }
      const since = url.searchParams.get("modified_after") ?? "";
      const include = url.searchParams.get("include")?.split(",");
      const status = url.searchParams.get("status");
      return list(
        woo.orders.filter(
          (o) => (o.date_modified_gmt ?? "9") >= since && (!include || include.includes(String(o.id))) && (!status || o.status === status),
        ),
      );
    }),
  shopify: createShopify(
    async (input, init) => {
      const url = new URL(String(input));
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
      expect(url.hostname).toBe("my-store.myshopify.com");
      if (url.pathname === "/admin/oauth/access_token") {
        shopify.logins.push(Object.fromEntries(new URLSearchParams(String(init?.body))));
        return shopify.refuse ?? json({ access_token: "shpat_x", scope: shopify.scope, expires_in: 86399 });
      }
      expect(new Headers(init?.headers).get("x-shopify-access-token")).toBe("shpat_x");
      const { query, variables } = JSON.parse(String(init?.body));
      shopify.asked.push({ query, variables });
      if (shopify.once.length) return shopify.once.shift();
      const first = (field: string) => Number(query.match(new RegExp(`${field}\\(first: (\\d+)`))[1]);
      const list = (all: any[], size: number, after?: string | null) => {
        const end = Number(after ?? 0) + size;
        return { nodes: all.slice(Number(after ?? 0), end), pageInfo: { hasNextPage: end < all.length, endCursor: String(end) } };
      };
      const shop = { name: "My Store", currencyCode: shopify.currency };
      if (query.startsWith("query Check")) return json({ data: { shop, orders: { nodes: [] }, products: { nodes: [] } } });
      if (query.startsWith("query Items")) {
        return json({ data: { order: { lineItems: list(shopify.orders.find((o) => o.id === variables.id).lineItems, first("lineItems"), variables.after) } } });
      }
      if (query.startsWith("query Variants")) {
        return json({ data: { product: { variants: list(shopify.products.find((p) => p.id === variables.id).variants, first("variants"), variables.after) } } });
      }
      if (query.startsWith("query Products")) {
        const products = list(shopify.products, first("products"), variables.after);
        products.nodes = products.nodes.map((p) => (p.variants ? { ...p, variants: list(p.variants, first("variants")) } : p));
        return json({ data: { shop, productsCount: { count: shopify.products.length }, products } });
      }
      const since = variables.query.match(/^updated_at:>='(.+)'$/)?.[1];
      const names = [...variables.query.matchAll(/name:"(.+?)"/g)].map((m) => m[1]);
      const found = shopify.orders.filter((o) => (since ? o.updatedAt >= since : names.some((n) => o.name.startsWith(n))));
      const orders = list(found, first("orders"), variables.after);
      orders.nodes = orders.nodes.map((o) => (o.lineItems ? { ...o, lineItems: list(o.lineItems, first("lineItems")) } : o));
      return json({ data: { orders } });
    },
    async (ms) => shopify.paused.push(ms),
  ),
  noon: createNoon(
    async (input, init) => {
      const url = new URL(String(input));
      const headers = new Headers(init?.headers);
      const json = (body: unknown, status = 200, more = {}) => new Response(JSON.stringify(body), { status, headers: more });
      expect(url.origin).toBe("https://noon-api-gateway.noon.partners");
      expect(headers.get("user-agent")).toBeTruthy();
      if (url.pathname === "/identity/public/v1/api/login") {
        const { token, default_project_code } = JSON.parse(String(init?.body));
        const [head, claims, signature] = token.split(".");
        const said = JSON.parse(Buffer.from(claims, "base64url").toString());
        const good = verify("RSA-SHA256", Buffer.from(`${head}.${claims}`), noonPair.publicKey, Buffer.from(signature, "base64url"));
        if (!good || said.sub !== "key-1" || Math.abs(said.iat - Date.now() / 1000) > 5 || !said.jti || default_project_code !== "PRJ1") return json({}, 401);
        const res = json({});
        res.headers.append("set-cookie", `session=s${++noon.logins}; Path=/; HttpOnly`);
        res.headers.append("set-cookie", "project=PRJ1; Secure");
        return res;
      }
      expect(init?.method ?? "GET").toBe("GET");
      noon.calls.push(url.pathname);
      if (noon.once.length) return json({}, noon.once.shift());
      expect(headers.get("cookie")).toBe(`session=s${noon.logins}; project=PRJ1`);
      const sku = decodeURIComponent(url.pathname.split("/offer/v1/product/")[1]!);
      return noon.offers[sku] ? json(noon.offers[sku]) : json({ status_id: 5, status_code: "NOT_FOUND", message: "", details: [] }, 404);
    },
    async (ms) => noon.paused.push(ms),
  ),
  website: createWebsite(async (address, headers) => {
    const url = new URL(address);
    site.calls.push(url);
    const json = (body: unknown, status = 200) => ({ status, headers: {}, text: JSON.stringify(body) });
    if (site.answer) return site.answer;
    if (!site.open && headers.authorization !== "Bearer a-long-enough-key-123") return json({}, 401);
    const { list, page = "1", changed_since, reference } = Object.fromEntries(url.searchParams);
    if (list === "store") return json(site.store);
    const rows = list === "products" ? site.products : site.orders.filter((o) => (reference ? reference.split(",").includes(String(o.reference)) : (o.changed ?? "9") >= changed_since!));
    const end = Number(page) * site.size;
    return json({ [list!]: rows.slice(end - site.size, end), more: end < rows.length, ...(list === "products" && { total: rows.length }) });
  }),
  },
};
const app = buildApp(db, uploads, services);

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
await app.ready();
const routes = app.guarded.filter((r) => r.method !== "HEAD") as { method: Method; url: string }[];

const owner = { name: "Test Owner", email: "owner@example.com", password: "test-password-1", workspace: "Test Co" };
let cookie: string;
const sessionCookie = (res: { headers: Record<string, unknown> }) => String(res.headers["set-cookie"]).split(";")[0]!;

beforeAll(async () => {
  const admin = new pg.Client(`${server}/postgres`);
  await admin.connect();
  await admin.query("drop database if exists logix_test with (force)");
  await admin.query("create database logix_test");
  await admin.end();
  await runMigrations(testDatabase);
  const res = await app.inject({ method: "POST", url: "/auth/signup", payload: owner });
  cookie = sessionCookie(res);
});
beforeEach(async () => {
  await db.$executeRawUnsafe("truncate marketplaces, transfers cascade");
  await db.$executeRawUnsafe("update workspaces set currency = 'USD', country = '', low_stock_at = 5, target_roas = 300");
});
afterAll(async () => {
  await app.close();
  await db.$disconnect();
  await rm(uploads, { recursive: true });
});

async function call(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object, as = cookie) {
  const res = await app.inject({ method, url, payload, headers: { cookie: as } });
  return { status: res.statusCode, body: res.body ? res.json() : undefined };
}

async function marketplace(name = "Main store") {
  return (await call("POST", "/marketplaces", { name, currency: "USD" })).body.id as string;
}

const shirt = {
  name: "Shirt",
  optionNames: ["Size"],
  variants: [
    { sku: "SH-S", options: { Size: "S" }, priceCents: 1999, stock: 10 },
    { sku: "SH-M", options: { Size: "M" }, priceCents: 1999, stock: 3 },
    { sku: "SH-L", options: { Size: "L" }, priceCents: 2199 },
  ],
};

test("creates a product with variants and opening stock", async () => {
  const id = await marketplace();
  const created = await call("POST", `/marketplaces/${id}/products`, shirt);
  expect(created.status).toBe(201);
  expect(created.body.variants).toHaveLength(3);

  const { body: product } = await call("GET", `/products/${created.body.id}`);
  expect(product.variants.map((v: any) => v.options.Size)).toEqual(["S", "M", "L"]);

  const movements = await call("GET", `/products/${created.body.id}/movements`);
  expect(movements.body.map((m: any) => [m.sku, m.delta, m.reason])).toEqual([
    ["SH-M", 3, "initial"],
    ["SH-S", 10, "initial"],
  ]);
  const totals = await call("GET", `/marketplaces/${id}`);
  expect(totals.body).toMatchObject({
    productCount: 1,
    variantCount: 3,
    units: 13,
    values: [{ currency: "USD", cents: 13 * 1999 }],
    lowCount: 1,
    outCount: 1,
  });
});

test("an empty marketplace has zero totals", async () => {
  const { body } = await call("GET", `/marketplaces/${await marketplace()}`);
  expect(body).toMatchObject({ productCount: 0, variantCount: 0, units: 0, values: [], lowCount: 0, outCount: 0 });
});

test("a rejected product leaves nothing behind", async () => {
  const id = await marketplace();
  await call("POST", `/marketplaces/${id}/products`, shirt);
  const clash = await call("POST", `/marketplaces/${id}/products`, {
    name: "Other",
    variants: [{ sku: "sh-s", priceCents: 1 }],
  });
  expect(clash).toMatchObject({ status: 409, body: { message: expect.stringContaining("SKU") } });
  expect((await call("GET", `/products?marketplace=${id}`)).body.total).toBe(1);
});

test("the same SKU can be used in another marketplace", async () => {
  await call("POST", `/marketplaces/${await marketplace("A")}/products`, shirt);
  expect((await call("POST", `/marketplaces/${await marketplace("B")}/products`, shirt)).status).toBe(201);
});

test("variant options must match the product and be unique", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  const add = (options: object) =>
    call("POST", `/products/${product.id}/variants`, { sku: "X", priceCents: 1, options });
  expect((await add({})).status).toBe(400);
  expect((await add({ Color: "Red" })).status).toBe(400);
  expect((await add({ Size: "S" })).status).toBe(409);
  expect((await add({ Size: "XL" })).status).toBe(201);
});

test("stock changes are recorded and can't go below zero", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  const variant = product.variants[0];
  const adjust = (delta: number) => call("POST", `/variants/${variant.id}/stock`, { delta, reason: "sold" });

  expect((await adjust(-4)).body.variant.stock).toBe(6);
  expect((await adjust(-7)).status).toBe(409);
  expect((await adjust(0)).status).toBe(400);

  // 10 sales at once against 6 units: exactly 6 succeed.
  const results = await Promise.all(Array.from({ length: 10 }, () => adjust(-1)));
  expect(results.filter((r) => r.status === 200)).toHaveLength(6);

  const { body: after } = await call("GET", `/products/${product.id}`);
  const { body: movements } = await call("GET", `/products/${product.id}/movements`);
  const ledger = movements.filter((m: any) => m.variantId === variant.id).reduce((n: number, m: any) => n + m.delta, 0);
  expect(after.variants.find((v: any) => v.id === variant.id).stock).toBe(0);
  expect(ledger).toBe(0);
});

test("stock can't be changed by editing a variant", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  expect((await call("PATCH", `/variants/${product.variants[0].id}`, { stock: 99 })).status).toBe(400);
  const updated = await call("PATCH", `/variants/${product.variants[0].id}`, { priceCents: 500 });
  expect(updated.body).toMatchObject({ priceCents: 500, stock: 10, lowStockAt: 5 });
});

test("searches and filters products", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  await call("POST", `/marketplaces/${id}/products`, {
    name: "100% mug",
    variants: [{ sku: "MUG", priceCents: 1, stock: 50 }],
  });
  const names = async (query: string) =>
    (await call("GET", `/products?marketplace=${id}&${query}`)).body.items.map((p: any) => p.name);

  expect(await names("")).toEqual(["100% mug", "Shirt"]);
  expect(await names("q=sh-m")).toEqual(["Shirt"]);
  expect(await names("q=%25")).toEqual(["100% mug"]);
  expect(await names("stock=low")).toEqual(["Shirt"]);
  expect(await names("stock=out")).toEqual(["Shirt"]);

  await call("PATCH", `/products/${product.id}`, { status: "archived" });
  expect(await names("")).toEqual(["100% mug"]);
  expect(await names("status=archived")).toEqual(["Shirt"]);
});

test("deleting respects what depends on it", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  expect(await call("DELETE", `/marketplaces/${id}`)).toMatchObject({
    status: 409,
    body: { message: expect.stringContaining("still has products") },
  });

  const [a, b, c] = product.variants;
  expect((await call("DELETE", `/variants/${a.id}`)).status).toBe(204);
  expect((await call("DELETE", `/variants/${b.id}`)).status).toBe(204);
  expect((await call("DELETE", `/variants/${c.id}`)).status).toBe(409);
  expect((await call("DELETE", `/products/${product.id}`)).status).toBe(204);
  expect((await call("DELETE", `/marketplaces/${id}`)).status).toBe(204);
});

test("reports bad input and missing records clearly", async () => {
  await marketplace("Shop");
  expect((await call("POST", "/marketplaces", { name: "SHOP", currency: "USD" })).status).toBe(409);
  expect((await call("POST", "/marketplaces", { name: " ", currency: "USD" })).body.message).toBe("Enter a name.");
  expect((await call("GET", "/products/not-an-id")).status).toBe(400);
  expect((await call("GET", `/marketplaces/${crypto.randomUUID()}`)).status).toBe(404);
});

test("colors belong to the color option and can be added with a variant", async () => {
  const id = await marketplace();
  const navy = { name: "Navy", hex: "#1F3A6E", image: null };
  const body = {
    name: "Cap",
    optionNames: ["Color"],
    colorOption: "Color",
    colors: [navy],
    variants: [{ sku: "CAP-N", options: { Color: "Navy" }, priceCents: 1 }],
  };
  const create = (changes: object) => call("POST", `/marketplaces/${id}/products`, { ...body, ...changes });
  expect((await create({ colorOption: "Size" })).status).toBe(400);
  expect((await create({ colors: [{ ...navy, hex: "navy" }] })).status).toBe(400);
  expect((await create({ colors: [navy, { ...navy, name: "navy" }] })).status).toBe(400);

  const { body: product } = await create({});
  const added = await call("POST", `/products/${product.id}/variants`, {
    sku: "CAP-R",
    options: { Color: "Red" },
    priceCents: 1,
    color: { hex: "#cc0000", image: null },
  });
  expect(added.status).toBe(201);
  expect((await call("GET", `/products/${product.id}`)).body.colors).toEqual([
    { ...navy, hex: "#1f3a6e" },
    { name: "Red", hex: "#cc0000", image: null },
  ]);
});

test("uploads images, and only images", async () => {
  const upload = async (data: Buffer, filename: string) => {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(data)]), filename);
    const request = new Request("http://test", { method: "POST", body: form });
    const res = await app.inject({
      method: "POST",
      url: "/uploads",
      headers: { "content-type": request.headers.get("content-type")!, cookie },
      payload: Buffer.from(await request.arrayBuffer()),
    });
    return { status: res.statusCode, body: res.json() };
  };
  const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(100)]);
  const { status, body } = await upload(png, "photo.png");
  expect(status).toBe(201);
  const served = await app.inject({ url: body.path, headers: { cookie } });
  expect(served.headers["content-type"]).toBe("image/png");
  expect(served.rawPayload.equals(png)).toBe(true);

  expect((await upload(Buffer.from("<script>alert(1)</script>"), "fake.png")).status).toBe(400);
  expect((await upload(Buffer.concat([png, Buffer.alloc(10 * 1024 * 1024)]), "big.png")).status).toBe(413);
  expect((await app.inject({ url: "/uploads/..%2Fserver.ts", headers: { cookie } })).statusCode).toBe(400);

  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, { ...shirt, images: [body.path] });
  expect(product.images).toEqual([body.path]);
  expect((await call("PATCH", `/products/${product.id}`, { images: ["javascript:alert(1)"] })).status).toBe(400);
});

test("the dashboard sums stock changes per day and lists what to restock", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  await call("POST", `/variants/${product.variants[0].id}/stock`, { delta: -4, reason: "sold" });

  const { body } = await call("GET", "/dashboard?days=7");
  expect(body.daily).toHaveLength(7);
  expect(body.daily.at(-1)).toMatchObject({ added: 13, removed: 4 });
  expect(body.daily[0]).toMatchObject({ added: 0, removed: 0 });
  expect(body.restock.map((r: any) => r.variant.sku)).toEqual(["SH-L", "SH-M"]);
  expect(body.recent[0]).toMatchObject({ delta: -4, variant: { sku: "SH-S" }, product: { name: "Shirt" } });

  await call("PATCH", `/products/${product.id}`, { status: "archived" });
  expect((await call("GET", "/dashboard")).body.restock).toEqual([]);
  expect((await call("GET", "/movements?pageSize=2")).body).toMatchObject({ total: 3, items: [{}, {}] });
  expect((await call("GET", "/dashboard?days=8")).status).toBe(400);
});

test("each price has its own currency, and totals never mix them", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, {
    name: "Mug",
    optionNames: ["Size"],
    variants: [
      { sku: "MUG-S", options: { Size: "S" }, priceCents: 1000, stock: 2 },
      { sku: "MUG-L", options: { Size: "L" }, priceCents: 50000, currency: "INR", stock: 3 },
    ],
  });
  expect(product.variants.map((v: any) => v.currency)).toEqual(["USD", "INR"]);
  const values = async () => (await call("GET", `/marketplaces/${id}`)).body.values;
  expect(await values()).toEqual([
    { currency: "INR", cents: 150000 },
    { currency: "USD", cents: 2000 },
  ]);

  await call("PATCH", `/variants/${product.variants[1].id}`, { currency: "USD" });
  expect(await values()).toEqual([{ currency: "USD", cents: 152000 }]);
  expect((await call("PATCH", `/variants/${product.variants[1].id}`, { currency: "XXX" })).status).toBe(400);

  // Changing the default leaves existing prices alone.
  await call("PATCH", `/marketplaces/${id}`, { currency: "AED" });
  expect(await values()).toEqual([{ currency: "USD", cents: 152000 }]);
});

test("everything needs a session except signing in", async () => {
  for (const url of ["/marketplaces", "/products", "/dashboard", "/movements", "/auth/me", "/nowhere"]) {
    expect((await call("GET", url, undefined, "")).status).toBe(401);
  }
  expect((await call("POST", "/marketplaces", { name: "X", currency: "USD" }, "logix_session=made-up")).status).toBe(
    401,
  );
  expect((await app.inject({ url: `/uploads/${crypto.randomUUID()}.png` })).statusCode).toBe(401);
  expect((await call("GET", "/auth/status", undefined, "")).body).toEqual({ user: null, isFirst: false, canSignUp: true });
  expect((await call("POST", "/auth/signup", owner, "")).status).toBe(409);
});

test("signs in and out", async () => {
  const wrong = await call("POST", "/auth/login", { ...owner, password: "nope" }, "");
  const unknown = await call("POST", "/auth/login", { ...owner, email: "nobody@example.com" }, "");
  expect([wrong.status, unknown.status]).toEqual([401, 401]);
  expect(wrong.body).toEqual(unknown.body);

  const res = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email: " Owner@Example.com ", password: owner.password },
  });
  expect(res.statusCode).toBe(200);
  expect(res.body).not.toContain("assword");
  expect(res.headers["set-cookie"]).toMatch(/HttpOnly; SameSite=Lax/);
  const session = sessionCookie(res);
  expect((await call("GET", "/auth/me", undefined, session)).body).toMatchObject({ email: owner.email });
  await call("POST", "/auth/logout", undefined, session);
  expect((await call("GET", "/auth/me", undefined, session)).status).toBe(401);
  expect((await call("GET", "/auth/me")).status).toBe(200);
});

test("updates the profile and password", async () => {
  expect((await call("PATCH", "/auth/me", { name: "Sam", avatar: "https://example.com/a.png" })).status).toBe(400);
  expect((await call("PATCH", "/auth/me", { name: "Sam" })).body).toMatchObject({ name: "Sam", email: owner.email });

  const old = cookie;
  const change = { currentPassword: owner.password, newPassword: "test-password-2" };
  expect((await call("POST", "/auth/password", { ...change, currentPassword: "nope" })).status).toBe(400);
  expect((await call("POST", "/auth/password", { ...change, newPassword: "short" })).status).toBe(400);
  const res = await app.inject({ method: "POST", url: "/auth/password", payload: change, headers: { cookie } });
  expect(res.statusCode).toBe(204);
  cookie = sessionCookie(res);
  expect((await call("GET", "/auth/me", undefined, old)).status).toBe(401);
  expect((await call("GET", "/auth/me")).status).toBe(200);
  expect((await call("POST", "/auth/login", owner, "")).status).toBe(401);
});

test("an expired session no longer works", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email: owner.email, password: "test-password-2" },
  });
  const session = sessionCookie(res);
  await db.$executeRawUnsafe(
    "update sessions set expires_at = now() - interval '1 minute' where created_at = (select max(created_at) from sessions)",
  );
  expect((await call("GET", "/auth/me", undefined, session)).status).toBe(401);
});

test("limits password guessing", async () => {
  const guess = () => call("POST", "/auth/login", { email: "victim@example.com", password: "guess" }, "");
  const results = await Promise.all(Array.from({ length: 12 }, guess));
  expect(results.filter((r) => r.status === 429)).toHaveLength(2);
});

test("performance compares sales with the period before, at the price when sold", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  const [small, medium] = product.variants;
  const sell = (variant: string, n: number) =>
    call("POST", `/variants/${variant}/stock`, { delta: -n, reason: "sold" });

  await sell(small.id, 4);
  await db.$executeRawUnsafe("update stock_movements set created_at = now() - interval '10 days' where reason = 'sold'");
  await call("PATCH", `/variants/${small.id}`, { priceCents: 3000 });
  await sell(small.id, 1);
  await call("PATCH", `/variants/${medium.id}`, { currency: "AED", priceCents: 5000 });
  await sell(medium.id, 2);
  await call("POST", `/variants/${medium.id}/stock`, { delta: 1, reason: "returned" });
  expect((await call("POST", `/variants/${small.id}/stock`, { delta: 1, reason: "sold" })).status).toBe(400);

  const { body } = await call("GET", "/performance?days=7");
  expect(body.marketplaces).toEqual([
    {
      id,
      current: {
        units: 3,
        sales: 2,
        revenue: [
          { currency: "AED", cents: 10000 },
          { currency: "USD", cents: 3000 },
        ],
      },
      previous: { units: 4, sales: 1, revenue: [{ currency: "USD", cents: 4 * 1999 }] },
    },
  ]);

  // A second product's sales stay out of the first one's figures.
  const { body: cap } = await call("POST", `/marketplaces/${id}/products`, {
    name: "Cap",
    variants: [{ sku: "CAP", priceCents: 100, stock: 90 }],
  });
  await sell(cap.variants[0].id, 5);
  const own = (await call("GET", `/products/${product.id}/performance?days=7`)).body;
  expect(own.current).toEqual(body.marketplaces[0].current);
  expect(own.previous).toEqual(body.marketplaces[0].previous);
  expect(own.sold).toEqual({ [small.id]: 1, [medium.id]: 2, [product.variants[2].id]: 0 });
  expect(own.daily).toHaveLength(7);
  expect(own.daily.at(-1)).toMatchObject({ removed: 3 });
  expect((await call("GET", `/products/${id}/performance`)).status).toBe(404);

  // Small has 5 left, at its low level; Medium 2; Large none.
  expect(body.health[0]).toMatchObject({ product: { name: "Shirt" }, total: 3, inStock: 0, low: 2, out: 1 });
});

test("filters products by color, size and stock of the same variant", async () => {
  const id = await marketplace();
  await call("POST", `/marketplaces/${id}/products`, {
    name: "Scrub",
    optionNames: ["Color", "Size"],
    colorOption: "Color",
    variants: [
      { sku: "A", options: { Color: "Navy", Size: "M" }, priceCents: 1, stock: 50 },
      { sku: "B", options: { Color: "Red", Size: "M" }, priceCents: 1, stock: 0 },
      { sku: "C", options: { Color: "Navy", Size: "L" }, priceCents: 1, stock: 2 },
    ],
  });
  await call("POST", `/marketplaces/${id}/products`, {
    name: "Cap",
    colors: [{ name: "Red", hex: "#ff0000", image: null }],
    variants: [{ sku: "D", priceCents: 1, stock: 9 }],
  });
  expect((await call("GET", "/products/filters")).body).toEqual({ colors: ["Navy", "Red"], sizes: ["M", "L"] });

  const found = async (query: string) =>
    (await call("GET", `/products?${query}`)).body.items.flatMap((p: any) =>
      p.variants.filter((v: any) => v.matches).map((v: any) => v.sku),
    );
  expect(await found("")).toEqual(["D", "A", "B", "C"]);
  expect(await found("color=red")).toEqual(["D", "B"]);
  expect(await found("color=navy&size=m")).toEqual(["A"]);
  expect(await found("color=navy&stock=out")).toEqual([]);
  expect(await found("stock=ok")).toEqual(["D", "A"]);
  expect((await call("GET", "/products?q=navy")).body.total).toBe(1);
});

test("remembers which kind of marketplace it is", async () => {
  const made = await call("POST", "/marketplaces", { name: "Amazon UAE", channel: "amazon", currency: "AED" });
  expect(made.body.channel).toBe("amazon");
  const url = `/marketplaces/${made.body.id}`;
  expect((await call("PATCH", url, { name: "Noon UAE", channel: "noon" })).status).toBe(200);
  expect((await call("GET", url)).body).toMatchObject({ name: "Noon UAE", channel: "noon" });
  expect((await call("PATCH", url, { channel: "ebay" })).status).toBe(400);
  const plain = await call("POST", "/marketplaces", { name: "Market stall", currency: "AED" });
  expect(plain.body.channel).toBe("other");
});

async function shop() {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  const [small, medium, large] = product.variants;
  const order = (items: object[], fields = {}) => call("POST", `/marketplaces/${id}/orders`, { items, ...fields });
  const stock = async () =>
    (await call("GET", `/products/${product.id}`)).body.variants.map((v: any) => v.stock as number);
  const status = (orderId: string, body: object) => call("POST", `/orders/${orderId}/status`, body);
  return { id, product, small, medium, large, order, stock, status };
}

test("an order takes stock and counts as one sale at its own price", async () => {
  const { id, product, small, medium, order, stock } = await shop();
  const created = await order(
    [
      { variantId: small.id, quantity: 2, priceCents: 1500 },
      { variantId: medium.id, quantity: 1 },
    ],
    { reference: "A-1", customerName: "Sam" },
  );
  expect(created).toMatchObject({ status: 201, body: { status: "new", currency: "USD", reference: "A-1" } });
  expect(await stock()).toEqual([8, 2, 0]);

  const { body: performance } = await call("GET", "/performance?days=7");
  expect(performance.marketplaces[0].current).toEqual({
    units: 3,
    sales: 1,
    revenue: [{ currency: "USD", cents: 2 * 1500 + 1999 }],
  });

  // It reads the same after the product is gone.
  await call("DELETE", `/products/${product.id}`);
  const { body } = await call("GET", `/orders/${created.body.id}`);
  expect(body.marketplace.id).toBe(id);
  expect(body.items).toMatchObject([
    { productName: "Shirt", sku: "SH-S", variantName: "S", quantity: 2, priceCents: 1500, product: null },
    { productName: "Shirt", sku: "SH-M", variantName: "M", quantity: 1, priceCents: 1999, variant: null },
  ]);
  expect(await call("DELETE", `/marketplaces/${id}`)).toMatchObject({
    status: 409,
    body: { message: expect.stringContaining("has orders") },
  });
});

test("a rejected order changes nothing", async () => {
  const { small, medium, large, order, stock } = await shop();
  const short = await order([
    { variantId: small.id, quantity: 1 },
    { variantId: medium.id, quantity: 4 },
  ]);
  expect(short).toMatchObject({ status: 409, body: { message: expect.stringContaining("Only 3 of SH-M") } });
  expect((await order([])).status).toBe(400);
  expect((await order([{ variantId: small.id, quantity: 0 }])).status).toBe(400);
  expect((await order([{ variantId: crypto.randomUUID(), quantity: 1 }])).status).toBe(400);
  const twice = { variantId: small.id, quantity: 1 };
  expect((await order([twice, twice])).status).toBe(400);
  await call("PATCH", `/variants/${medium.id}`, { currency: "AED" });
  expect((await order([twice, { variantId: medium.id, quantity: 1 }])).status).toBe(400);

  const other = await marketplace("Other");
  expect((await call("POST", `/marketplaces/${other}/orders`, { items: [twice] })).status).toBe(400);
  expect((await call("POST", `/marketplaces/${large.id}/orders`, { items: [twice] })).status).toBe(404);

  expect(await stock()).toEqual([10, 3, 0]);
  expect((await call("GET", "/orders")).body.total).toBe(0);
});

test("simultaneous orders never sell more than there is", async () => {
  const { small, medium, order, stock } = await shop();
  const lines = [small, medium].map((v) => ({ variantId: v.id, quantity: 1 }));
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, i) => order(i % 2 ? lines : lines.toReversed())),
  );
  expect(results.filter((r) => r.status === 201)).toHaveLength(3);
  expect(results.filter((r) => r.status === 409)).toHaveLength(5);
  expect(await stock()).toEqual([7, 0, 0]);
});

test("cancelling puts stock back once and removes the revenue", async () => {
  const { product, small, order, stock, status } = await shop();
  const { body } = await order([{ variantId: small.id, quantity: 4 }]);
  const results = await Promise.all([1, 2, 3].map(() => status(body.id, { status: "cancelled" })));
  expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  expect(await stock()).toEqual([10, 3, 0]);
  const { body: performance } = await call("GET", "/performance?days=7");
  expect(performance.marketplaces[0].current).toEqual({ units: 0, sales: 0, revenue: [] });
  const { body: movements } = await call("GET", `/products/${product.id}/movements`);
  expect(movements.slice(0, 2).map((m: any) => [m.delta, m.reason, m.note])).toEqual([
    [4, "cancelled", `Order #${body.number}`],
    [-4, "sold", `Order #${body.number}`],
  ]);
});

test("orders move through their statuses, and returns restock when asked", async () => {
  const { small, order, stock, status } = await shop();
  const first = (await order([{ variantId: small.id, quantity: 1 }])).body.id;
  const second = (await order([{ variantId: small.id, quantity: 2 }])).body.id;

  expect((await status(first, { status: "returned", restock: true })).status).toBe(409);
  expect((await status(first, { status: "shipped", trackingNumber: "TR1" })).body).toMatchObject({
    status: "shipped",
    trackingNumber: "TR1",
  });
  expect((await status(first, { status: "cancelled" })).status).toBe(409);
  expect((await status(first, { status: "new" })).status).toBe(200);
  // Left out, the tracking number stays.
  expect((await status(first, { status: "delivered" })).body.trackingNumber).toBe("TR1");
  expect((await status(first, { status: "returned" })).status).toBe(400);
  expect((await status(first, { status: "returned", restock: false })).status).toBe(200);
  expect(await stock()).toEqual([7, 3, 0]);

  await status(second, { status: "shipped" });
  await status(second, { status: "returned", restock: true });
  expect(await stock()).toEqual([9, 3, 0]);
  expect((await status(second, { status: "new" })).status).toBe(409);

  const none = { new: 0, shipped: 0, delivered: 0, cancelled: 0, returned: 0 };
  await db.$executeRawUnsafe(`update orders set created_at = now() - interval '10 days' where id = '${first}'`);
  const { body: summary } = await call("GET", "/orders/summary?days=7");
  expect(summary).toMatchObject({ current: { ...none, returned: 1 }, previous: { ...none, returned: 1 } });
  expect(summary.daily.map((d: any) => d.orders)).toEqual([0, 0, 0, 0, 0, 0, 1]);
});

test("lists, searches and edits orders", async () => {
  const { id, small, medium, order, status } = await shop();
  const a = (await order([{ variantId: small.id, quantity: 1 }], { reference: "AMZ-1", customerName: "Sam" })).body;
  const b = (await order([{ variantId: medium.id, quantity: 1 }], { customerName: "Alex 100%" })).body;
  await status(a.id, { status: "shipped", trackingNumber: "TRACK9" });
  const found = async (query: string) =>
    (await call("GET", `/orders?${query}`)).body.items.map((o: any) => o.number as number);

  expect(await found("")).toEqual([b.number, a.number]);
  expect(await found(`marketplace=${id}&status=shipped`)).toEqual([a.number]);
  expect(await found(`marketplace=${await marketplace("Empty")}`)).toEqual([]);
  expect(await found(`q=%23${b.number}`)).toEqual([b.number]);
  for (const q of ["amz-1", "sam", "track9", "sh-s"]) expect(await found(`q=${q}`)).toEqual([a.number]);
  expect(await found("q=%25")).toEqual([b.number]);
  expect(await found("q=shirt")).toHaveLength(2);

  expect((await call("PATCH", `/orders/${b.id}`, { reference: "amz-1" })).status).toBe(409);
  expect((await order([{ variantId: small.id, quantity: 1 }], { reference: "AMZ-1" })).status).toBe(409);
  expect((await call("PATCH", `/orders/${b.id}`, { country: "AE", city: "Dubai" })).body).toMatchObject({
    country: "AE",
    city: "Dubai",
  });
  expect(await found("q=dubai")).toEqual([b.number]);
  expect((await call("PATCH", `/orders/${b.id}`, { country: "uae" })).status).toBe(400);
  expect((await call("PATCH", `/orders/${b.id}`, { status: "cancelled" })).status).toBe(400);
  expect((await call("GET", `/orders/${crypto.randomUUID()}`)).status).toBe(404);
});

async function twoPlaces() {
  const shopId = await marketplace("Shop");
  const warehouse = await call("POST", "/marketplaces", { name: "Depot", channel: "warehouse", currency: "USD" });
  const add = async (id: string, change = {}) =>
    (await call("POST", `/marketplaces/${id}/products`, { ...shirt, ...change })).body;
  const inShop = await add(shopId);
  const inDepot = await add(warehouse.body.id, {
    variants: [{ sku: "sh-s", options: { Size: "S" }, priceCents: 1999, stock: 40, lowStockAt: 20 }],
  });
  const move = (quantity: number, from = inDepot.variants[0].id, to = inShop.variants[0].id) =>
    call("POST", "/transfers", { fromVariantId: from, toVariantId: to, quantity });
  const summary = async (days = 7) => (await call("GET", `/inventory/summary?days=${days}`)).body;
  return { shopId, depotId: warehouse.body.id, inShop, inDepot, move, summary };
}

test("inventory adds up each SKU over every marketplace", async () => {
  const { shopId, inShop, inDepot, summary } = await twoPlaces();
  const list = async (query = "") => (await call("GET", `/inventory?${query}`)).body;
  const all = await list();
  expect(all.total).toBe(3);
  expect(all.items.map((i: any) => [i.key, i.units, i.level, i.listings.length])).toEqual([
    ["sh-s", 50, "ok", 2],
    ["sh-m", 3, "low", 1],
    ["sh-l", 0, "out", 1],
  ]);
  const keys = async (query: string) => (await list(query)).items.map((i: any) => i.key);
  expect(await keys("stock=low")).toEqual(["sh-m"]);
  expect(await keys("q=SH-S")).toEqual(["sh-s"]);
  expect(await keys("q=%25")).toEqual([]);
  expect(await keys("q=shirt&pageSize=2&page=2")).toEqual(["sh-l"]);

  expect(await summary()).toMatchObject({
    places: [
      { id: shopId, units: 13, before: 0 },
      { channel: "warehouse", units: 40, before: 0 },
    ],
    inTransit: { units: 0, before: 0, transfers: [] },
    skus: { ok: 1, low: 1, out: 1 },
  });

  // Yesterday's level is worked out from what has changed since.
  await db.$executeRawUnsafe("update stock_movements set created_at = now() - interval '10 days'");
  await call("POST", `/variants/${inShop.variants[0].id}/stock`, { delta: -3, reason: "sold" });
  expect((await summary()).places[0]).toMatchObject({ units: 10, before: 13 });

  await call("PATCH", `/products/${inDepot.id}`, { status: "archived" });
  expect((await list("q=sh-s")).items[0]).toMatchObject({ units: 7, listings: [{ variant: { sku: "SH-S" } }] });
  expect((await summary()).places[1].units).toBe(0);
});

test("stock moves between marketplaces and is in transit until received", async () => {
  const { inShop, inDepot, move, summary } = await twoPlaces();
  const units = async () => {
    const { places, inTransit } = await summary();
    return [...places.map((p: any) => p.units), inTransit.units];
  };
  expect((await move(41)).status).toBe(409);
  expect((await move(0)).status).toBe(400);
  expect((await move(1, inDepot.variants[0].id, inShop.variants[1].id)).status).toBe(400);
  expect((await move(1, inShop.variants[0].id, inShop.variants[0].id)).status).toBe(400);
  expect(await units()).toEqual([13, 40, 0]);

  const first = (await move(15)).body;
  expect(await units()).toEqual([13, 25, 15]);
  const finish = (id: string, status: string) => call("POST", `/transfers/${id}/status`, { status });
  const results = await Promise.all([1, 2, 3].map(() => finish(first.id, "received")));
  expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  expect(await units()).toEqual([28, 25, 0]);

  const second = (await move(5)).body;
  expect((await finish(second.id, "cancelled")).status).toBe(200);
  expect(await units()).toEqual([28, 25, 0]);

  // Moving stock isn't selling it.
  const { body } = await call("GET", "/performance?days=7");
  expect(body.marketplaces.every((m: any) => m.current.units === 0)).toBe(true);

  const third = (await move(2)).body;
  await db.$executeRawUnsafe(`update transfers set created_at = now() - interval '10 days' where id = '${third.id}'`);
  expect((await summary()).inTransit).toMatchObject({ units: 2, before: 2 });
  await call("DELETE", `/products/${inShop.id}`);
  expect((await finish(third.id, "received")).status).toBe(409);
  expect((await finish(third.id, "cancelled")).status).toBe(200);
  expect(await units()).toEqual([0, 25, 0]);
});

test("sales compares revenue and profit per marketplace, one currency at a time", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, {
    ...shirt,
    variants: [
      { sku: "A", options: { Size: "S" }, priceCents: 1000, costCents: 600, stock: 50 },
      { sku: "B", options: { Size: "M" }, priceCents: 500, stock: 50 },
    ],
  });
  const [a, b] = product.variants;
  const order = async (items: object[]) => (await call("POST", `/marketplaces/${id}/orders`, { items })).body;
  const sales = async (query = "") => (await call("GET", `/sales?days=7${query}`)).body;

  await order([{ variantId: a.id, quantity: 1 }]);
  await db.$executeRawUnsafe("update stock_movements set created_at = now() - interval '8 days' where reason = 'sold'");
  await call("PATCH", `/variants/${a.id}`, { costCents: 900 });
  await order([
    { variantId: a.id, quantity: 2, priceCents: 1200 },
    { variantId: b.id, quantity: 1 },
  ]);
  await call("POST", `/variants/${b.id}/stock`, { delta: -1, reason: "sold" });
  const cancelled = await order([{ variantId: a.id, quantity: 9 }]);
  await call("POST", `/orders/${cancelled.id}/status`, { status: "cancelled" });

  const body = await sales();
  expect(body).toMatchObject({ currency: "USD", currencies: ["USD"] });
  expect(body.marketplaces).toEqual([
    {
      id,
      name: "Main store",
      channel: "other",
      // B has no cost, so only A counts toward profit.
      current: { revenue: 3400, units: 4, orders: 2, profit: 600, costedRevenue: 2400 },
      // The cost at the time, not today's.
      previous: { revenue: 1000, units: 1, orders: 1, profit: 400, costedRevenue: 1000 },
    },
  ]);
  expect(body.daily).toHaveLength(7);
  expect(body.daily.at(-1)).toMatchObject({ current: 3400, previous: 0 });
  expect(body.daily.at(-2)).toMatchObject({ current: 0, previous: 1000 });

  const other = await marketplace("Other");
  expect((await sales(`&marketplaces=${other}`)).marketplaces).toMatchObject([{ id: other, current: { revenue: 0 } }]);
  expect((await sales(`&marketplaces=${other},${id}`)).marketplaces).toHaveLength(2);
  expect((await call("GET", "/sales?marketplaces=nope")).status).toBe(400);

  await call("PATCH", `/variants/${b.id}`, { currency: "AED" });
  await call("POST", `/variants/${b.id}/stock`, { delta: -1, reason: "sold" });
  expect((await sales()).currencies).toEqual(["USD", "AED"]);
  expect((await sales("&currency=AED")).marketplaces[0].current.revenue).toBe(500);
});

test("campaigns keep each month's budget and compare results with the period before", async () => {
  const id = await marketplace();
  const day = async (n: number) => {
    const rows = await db.$queryRawUnsafe<{ d: string }[]>(`select to_char((now() at time zone '${timeZone}')::date - ${n}, 'YYYY-MM-DD') as d`);
    return rows[0]!.d;
  };
  const rows = await db.$queryRawUnsafe<{ m: string }[]>(
    `select to_char(date_trunc('month', now() at time zone '${timeZone}') - n * interval '1 month', 'YYYY-MM') as m from generate_series(0, 5) n`,
  );
  const months = rows.map((r) => r.m);
  const make = (name: string, currency = "USD") =>
    call("POST", `/marketplaces/${id}/campaigns`, { name, currency, budget: { month: months[3], cents: 10000 } });
  const campaign = (await make("Core")).body;
  expect((await make("CORE")).status).toBe(409);
  const enter = (date: string, spendCents: number) =>
    call("PUT", `/campaigns/${campaign.id}/days/${date}`, { spendCents, salesCents: spendCents * 4, clicks: 10, conversions: 1 });
  const ads = async (query = "") => (await call("GET", `/advertising?days=7${query}`)).body;

  await call("PATCH", `/campaigns/${campaign.id}`, { budget: { month: months[0], cents: 25000 }, status: "paused" });
  await enter(await day(0), 999);
  await enter(await day(0), 500);
  await enter(await day(7), 300);
  expect((await enter(await day(-2), 1)).status).toBe(400);
  expect((await call("GET", `/campaigns/${campaign.id}/days/${await day(0)}`)).body.spendCents).toBe(500);
  expect((await call("GET", `/campaigns/${campaign.id}/days/${await day(3)}`)).body.spendCents).toBe(0);

  const body = await ads();
  expect(body.months.map((m: any) => m.budget)).toEqual([0, 0, 10000, 10000, 10000, 25000]);
  expect(body.months.reduce((n: number, m: any) => n + m.spend, 0)).toBe(800);
  expect(body.campaigns).toMatchObject([
    {
      name: "Core",
      status: "paused",
      marketplace: { id, name: "Main store" },
      budget: 25000,
      current: { spend: 500, sales: 2000, clicks: 10, conversions: 1 },
      previous: { spend: 300, sales: 1200, clicks: 10, conversions: 1 },
    },
  ]);
  await make("Abroad", "AED");
  expect((await ads()).campaigns).toHaveLength(1);
  expect((await ads("&currency=AED")).campaigns.map((c: any) => c.name)).toEqual(["Abroad"]);
  expect((await ads(`&marketplaces=${crypto.randomUUID()}`))).toMatchObject({ currency: null, campaigns: [] });

  expect((await call("DELETE", `/marketplaces/${id}`)).body.message).toContain("ad campaigns");
  expect((await call("DELETE", `/campaigns/${campaign.id}`)).status).toBe(204);
  expect((await enter(await day(0), 1)).status).toBe(404);
});

test("growth compares two periods, lists what moved, and covers twelve months", async () => {
  const id = await marketplace();
  const add = async (name: string) =>
    (await call("POST", `/marketplaces/${id}/products`, { name, variants: [{ sku: name, priceCents: 1000, stock: 90 }] }))
      .body.variants[0].id as string;
  const [up, down, flat] = [await add("Up"), await add("Down"), await add("Flat")];
  const sell = (variant: string, delta: number) =>
    call("POST", `/variants/${variant}/stock`, { delta: -delta, reason: "sold" });

  await sell(down, 5);
  await sell(flat, 1);
  await db.$executeRawUnsafe("update stock_movements set created_at = now() - interval '8 days' where reason = 'sold'");
  await sell(up, 3);
  await sell(down, 1);
  await sell(flat, 1);

  const { body } = await call("GET", "/growth?days=7");
  expect(body).toMatchObject({
    currency: "USD",
    current: { revenue: 5000, units: 5, orders: 3 },
    previous: { revenue: 6000, units: 6, orders: 2 },
    growing: [{ name: "Up", current: 3000, previous: 0, marketplace: { id, name: "Main store" } }],
    slowing: [{ name: "Down", current: 1000, previous: 5000 }],
  });
  expect(body.growing).toHaveLength(1);
  expect(body.months).toHaveLength(12);
  expect(body.months.reduce((n: number, m: any) => n + m.revenue, 0)).toBe(11000);
  expect(new Set(body.months.map((m: any) => m.month)).size).toBe(12);

  const none = (await call("GET", `/growth?marketplaces=${await marketplace("Other")}`)).body;
  expect(none).toMatchObject({ current: { revenue: 0 }, growing: [], slowing: [] });
});

test("reports give the rows behind the figures", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, {
    name: "Cap",
    variants: [{ sku: "CAP", priceCents: 1050, costCents: 600, stock: 10 }],
  });
  const place = (body: object) =>
    call("POST", `/marketplaces/${id}/orders`, { items: [{ variantId: product.variants[0].id, quantity: 2 }], ...body });
  const { body: order } = await place({ reference: "A-1", country: "AE" });
  const { body: cancelled } = await place({});
  await call("POST", `/orders/${cancelled.id}/status`, { status: "cancelled" });
  const report = async (name: string) => {
    const { columns, rows } = (await call("GET", `/reports/${name}?days=7`)).body;
    return rows.map((row: unknown[]) => Object.fromEntries(columns.map((c: string, i: number) => [c, row[i]])));
  };

  expect(await report("sales")).toMatchObject([
    { SKU: "CAP", Order: order.number, Units: 2, "Unit price": 10.5, Revenue: 21, "Gross profit": 9 },
  ]);
  expect(await report("orders")).toMatchObject([
    { Order: cancelled.number, Status: "cancelled" },
    { Order: order.number, Status: "pending", "Marketplace order number": "A-1", Units: 2, Total: 21 },
  ]);
  expect(await report("inventory")).toMatchObject([{ SKU: "CAP", Stock: 8, "Value at selling price": 84 }]);

  // An empty report still has its headings.
  const empty = (await call("GET", "/reports/advertising")).body;
  expect(empty.rows).toEqual([]);
  expect(empty.columns).toContain("Ad spend");
  expect((await call("GET", "/reports/nope")).status).toBe(400);
});

test("settings start with defaults and change one at a time", async () => {
  const defaults = { name: "Test Co", logo: null, currency: "USD", country: "", lowStockAt: 5, targetRoas: 300 };
  const settings = async () => (await call("GET", "/me")).body.workspace;
  expect(await settings()).toMatchObject(defaults);
  await call("PATCH", "/workspace", { currency: "AED" });
  expect((await call("PATCH", "/workspace", { lowStockAt: 12 })).body).toMatchObject({
    ...defaults,
    currency: "AED",
    lowStockAt: 12,
  });
  expect((await call("PATCH", "/workspace", { targetRoas: 50 })).status).toBe(400);
  expect((await call("PATCH", "/workspace", { logo: "https://example.com/a.png" })).status).toBe(400);
  expect((await call("PATCH", "/workspace", { nextOrderNumber: 1 })).status).toBe(400);
  expect((await call("PATCH", "/workspace", {})).status).toBe(400);

  // A SKU added without a low stock level takes the one set here.
  const { body: product } = await call("POST", `/marketplaces/${await marketplace()}/products`, {
    name: "Cap",
    variants: [
      { sku: "A", options: {}, priceCents: 1 },
    ],
  });
  expect(product.variants[0].lowStockAt).toBe(12);
});

test("signs out other browsers but not this one", async () => {
  const token = () => `logix_session=${crypto.randomUUID()}`;
  const other = token();
  await db.$executeRawUnsafe(`insert into sessions (token_hash, user_id, expires_at)
    select encode(sha256('${other.split("=")[1]}'), 'hex'), id, now() + interval '1 day' from users`);
  expect((await call("GET", "/auth/me", undefined, other)).status).toBe(200);
  const { others } = (await call("GET", "/auth/sessions")).body;
  expect(others).toBeGreaterThan(0);
  expect((await call("DELETE", "/auth/sessions")).status).toBe(204);
  expect((await call("GET", "/auth/me", undefined, other)).status).toBe(401);
  expect((await call("GET", "/auth/sessions")).body).toEqual({ others: 0 });
});

/** Opens an account with its own workspace, and returns its cookie. */
async function signUp(email: string, workspace = email) {
  const payload = { name: "Someone", email, password: "test-password-1", workspace };
  return sessionCookie(await app.inject({ method: "POST", url: "/auth/signup", payload }));
}

/** Invites someone new to the test workspace with these permissions, and returns their cookie and ids. */
async function member(email: string, permissions: string[]) {
  const { body: role } = await call("POST", "/roles", { name: `Role of ${email}`, permissions });
  const { body: invite } = await call("POST", "/invites", { email, roleId: role.id });
  const payload = { token: invite.token, name: "Mem Ber", password: "test-password-1" };
  const res = await app.inject({ method: "POST", url: "/invites/accept", payload });
  expect(res.statusCode).toBe(204);
  const as = sessionCookie(res);
  return { as, roleId: role.id as string, id: (await call("GET", "/me", undefined, as)).body.user.id as string };
}

test("nothing of one workspace can be reached from another", async () => {
  const id = await marketplace("Secret place");
  const second = await marketplace("Secret place two");
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, shirt);
  const { body: copy } = await call("POST", `/marketplaces/${second}/products`, shirt);
  const variant = product.variants[0].id;
  const { body: order } = await call("POST", `/marketplaces/${id}/orders`, { items: [{ variantId: variant, quantity: 1 }] });
  const { body: transfer } = await call("POST", "/transfers", {
    fromVariantId: variant,
    toVariantId: copy.variants[0].id,
    quantity: 1,
  });
  const budget = { month: "2026-01", cents: 100 };
  const { body: campaign } = await call("POST", `/marketplaces/${id}/campaigns`, { name: "Secret ad", currency: "USD", budget });
  const { body: role } = await call("POST", "/roles", { name: "Secret role", permissions: [] });
  const { body: invite } = await call("POST", "/invites", { email: "secret@example.com", roleId: role.id });
  const ids: Record<string, string> = {
    marketplaces: id, products: product.id, variants: variant, orders: order.id,
    transfers: transfer.id, campaigns: campaign.id, roles: role.id, invites: invite.id,
  };

  const outsider = await signUp("outsider@example.com");
  // Every address there is, so that a new route is covered too.
  expect(routes.length).toBeGreaterThan(50);
  for (const { method, url } of routes) {
    const subject = url.match(/^\/(\w+)\/:id/)?.[1];
    if (subject) {
      const path = url.replace(":id", ids[subject]!).replace(":date", "2026-01-01");
      expect([method, url, (await call(method, path, method === "GET" ? undefined : {}, outsider)).status]).toEqual([method, url, 404]);
    } else if (method === "GET" && !url.includes(":")) {
      const { body } = await call("GET", url, undefined, outsider);
      expect([url, /secret|Shirt|SH-S|owner@/i.test(JSON.stringify(body))]).toEqual([url, false]);
    }
  }
  for (const name of ["sales", "orders", "inventory", "advertising"]) {
    expect((await call("GET", `/reports/${name}`, undefined, outsider)).body.rows).toEqual([]);
  }
  // Naming another workspace's marketplace in a filter finds nothing either.
  for (const url of [`/products?marketplace=${id}`, `/orders?marketplace=${id}`]) {
    expect((await call("GET", url, undefined, outsider)).body.total).toBe(0);
  }
  for (const url of [`/sales?marketplaces=${id}`, `/growth?marketplaces=${id}`, `/advertising?marketplaces=${id}`]) {
    expect(JSON.stringify((await call("GET", url, undefined, outsider)).body)).not.toContain(id);
  }
  expect((await call("GET", `/reports/inventory?marketplaces=${id}`, undefined, outsider)).body.rows).toEqual([]);

  // Nor can its things be named in a request.
  const own = (await call("POST", "/marketplaces", { name: "Secret place", currency: "USD" }, outsider)).body.id;
  const { body: theirs } = await call("POST", `/marketplaces/${own}/products`, shirt, outsider);
  const move = { fromVariantId: variant, toVariantId: theirs.variants[0].id, quantity: 1 };
  expect((await call("POST", "/transfers", move, outsider)).status).toBe(404);
  const items = [{ variantId: variant, quantity: 1 }];
  expect((await call("POST", `/marketplaces/${own}/orders`, { items }, outsider)).status).toBe(400);
  expect((await call("POST", "/invites", { email: "x@example.com", roleId: role.id }, outsider)).status).toBe(404);

  // Each workspace counts its own orders.
  const first = { items: [{ variantId: theirs.variants[0].id, quantity: 1 }] };
  expect((await call("POST", `/marketplaces/${own}/orders`, first, outsider)).body.number).toBe(1001);
  expect((await call("GET", "/marketplaces")).body).toHaveLength(2);
});

test("a role only allows what it says", async () => {
  const id = await marketplace();
  const { body: product } = await call("POST", `/marketplaces/${id}/products`, {
    name: "Cap",
    variants: [{ sku: "CAP", priceCents: 1000, costCents: 600, stock: 10 }],
  });
  const variant = product.variants[0].id;
  await call("POST", `/variants/${variant}/stock`, { delta: -1, reason: "sold" });
  const staff = await member("staff@example.com", ["products.manage", "reports.download"]);
  const as = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: object) => call(method, url, body, staff.as);

  // What a permission needs comes with it.
  expect((await as("GET", "/me")).body.permissions).toEqual(["products.view", "products.manage", "reports.download"]);
  for (const url of ["/orders", "/sales", "/growth", "/advertising", "/members", "/roles", "/invites"]) {
    expect([url, (await as("GET", url)).status]).toEqual([url, 403]);
  }
  expect((await as("POST", `/variants/${variant}/stock`, { delta: 1, reason: "received" })).status).toBe(403);
  expect((await as("POST", "/marketplaces", { name: "X", currency: "USD" })).status).toBe(403);
  expect((await as("PATCH", "/workspace", { name: "Mine" })).status).toBe(403);

  // Costs and revenue are left out, and saving doesn't clear a cost they couldn't see.
  for (const url of [`/products/${product.id}`, "/products", "/inventory", "/dashboard", "/movements"]) {
    const text = JSON.stringify((await as("GET", url)).body);
    expect([url, text.includes('"costCents":600')]).toEqual([url, false]);
    expect(text).toContain("CAP");
  }
  expect((await as("GET", `/products/${product.id}/performance`)).body.current).toMatchObject({ units: 1, revenue: [] });
  expect((await as("GET", "/performance")).body.marketplaces[0].current.revenue).toEqual([]);
  expect((await as("PATCH", `/variants/${variant}`, { priceCents: 1100, costCents: null })).status).toBe(200);
  expect((await call("GET", `/products/${product.id}`)).body.variants[0]).toMatchObject({ priceCents: 1100, costCents: 600 });

  expect((await as("GET", "/reports/inventory")).body.columns).not.toContain("Unit cost");
  expect((await as("GET", "/reports/sales")).status).toBe(403);

  // A change to the role counts from the next request.
  await call("PATCH", `/roles/${staff.roleId}`, { permissions: ["orders.view"] });
  expect((await as("GET", "/orders")).status).toBe(200);
  expect((await as("GET", "/products")).status).toBe(403);
  const [listed] = (await as("GET", "/marketplaces")).body;
  expect(listed).toMatchObject({ name: "Main store", units: 0, values: [] });

  await call("DELETE", `/members/${staff.id}`);
  expect((await as("GET", "/orders")).status).toBe(403);
  expect((await as("GET", "/me")).body).toMatchObject({ workspace: null, permissions: [] });
});

test("nobody can give themselves or others more than they have", async () => {
  const { body: all } = await call("GET", "/roles");
  expect(all.slice(0, 5).map((r: any) => r.name)).toEqual(["Owner", "Admin", "Manager", "Staff", "Viewer"]);
  const ownerRole = all[0].id;
  const admin = all[1].id;
  const me = (await call("GET", "/me")).body.user.id;
  const lead = await member("lead@example.com", ["members.manage", "orders.view"]);
  const other = await member("other@example.com", ["orders.view"]);
  const as = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: object) => call(method, url, body, lead.as);

  for (const roleId of [ownerRole, admin]) {
    expect((await as("PATCH", `/members/${other.id}`, { roleId })).status).toBe(403);
    expect((await as("POST", "/invites", { email: "new@example.com", roleId })).status).toBe(403);
  }
  expect((await as("PATCH", `/members/${lead.id}`, { roleId: admin })).status).toBe(409);
  expect((await as("PATCH", `/roles/${lead.roleId}`, { permissions: ["sales.view"] })).status).toBe(409);
  expect((await as("PATCH", `/roles/${other.roleId}`, { permissions: ["sales.view"] })).status).toBe(403);
  expect((await as("POST", "/roles", { name: "Big", permissions: ["sales.view"] })).status).toBe(403);
  expect((await as("DELETE", `/roles/${admin}`)).status).toBe(403);
  expect((await as("DELETE", `/members/${me}`)).status).toBe(403);
  // What they do have, they can pass on.
  expect((await as("PATCH", `/members/${other.id}`, { roleId: lead.roleId })).status).toBe(204);

  expect((await call("PATCH", `/roles/${ownerRole}`, { permissions: [] })).status).toBe(409);
  expect((await call("DELETE", `/members/${me}`)).status).toBe(409);
  expect((await call("DELETE", `/roles/${lead.roleId}`)).body.message).toContain("Members still have this role");
  expect((await call("POST", "/roles", { name: "ADMIN", permissions: [] })).status).toBe(409);
  expect((await call("POST", "/roles", { name: "X", permissions: ["everything"] })).status).toBe(400);
});

test("an invite works once, for the person it is for", async () => {
  const { body: roles } = await call("GET", "/roles");
  const roleId = roles.find((r: any) => r.name === "Viewer").id;
  const invite = async (email: string) => (await call("POST", "/invites", { email, roleId })).body.token as string;
  const accept = (body: object, as = "") =>
    app.inject({ method: "POST", url: "/invites/accept", payload: body, headers: { cookie: as } });

  const old = await invite("new@example.com");
  const token = await invite("New@Example.com");
  expect((await call("POST", "/invites/open", { token: old }, "")).status).toBe(404);
  expect((await call("POST", "/invites/open", { token }, "")).body).toEqual({
    email: "new@example.com", workspace: "Test Co", role: "Viewer", hasAccount: false, signedIn: false,
  });
  expect((await accept({ token, name: "New", password: "short" })).statusCode).toBe(400);
  expect((await accept({ token, name: "New", password: "test-password-1" })).statusCode).toBe(204);
  expect((await accept({ token, name: "New", password: "test-password-1" })).statusCode).toBe(404);
  expect((await call("POST", "/invites", { email: "new@example.com", roleId })).status).toBe(409);

  // Someone with an account joins with its password, or while signed in, and can go back and forth.
  const theirs = await signUp("both@example.com", "Their own");
  const second = await invite("both@example.com");
  expect((await accept({ token: second, password: "wrong" })).statusCode).toBe(400);
  // Being signed in as someone else isn't enough.
  expect((await accept({ token: second }, cookie)).statusCode).toBe(400);
  const joined = sessionCookie(await accept({ token: second }, theirs));
  const me = async () => (await call("GET", "/me", undefined, joined)).body;
  expect(await me()).toMatchObject({ workspace: { name: "Test Co" }, role: { name: "Viewer" } });
  const own = (await me()).workspaces.find((w: any) => w.name === "Their own").id;
  expect((await call("POST", "/workspace/switch", { id: own }, joined)).status).toBe(204);
  expect(await me()).toMatchObject({ workspace: { name: "Their own" }, role: { isOwner: true } });
  // The other browser stayed where it was.
  expect((await call("GET", "/me", undefined, theirs)).body.workspace.name).toBe("Their own");
  const notTheirs = (await call("GET", "/me", undefined, await signUp("third@example.com"))).body.workspace.id;
  expect((await call("POST", "/workspace/switch", { id: notTheirs }, joined)).status).toBe(404);

  const late = await invite("late@example.com");
  await db.$executeRawUnsafe("update invites set expires_at = now() - interval '1 minute'");
  expect((await accept({ token: late, name: "Late", password: "test-password-1" })).statusCode).toBe(404);
});

test("sign-up can be closed", async () => {
  process.env.ALLOW_SIGNUP = "false";
  try {
    const payload = { name: "A", email: "closed@example.com", password: "test-password-1", workspace: "A" };
    expect((await call("POST", "/auth/signup", payload, "")).status).toBe(403);
    expect((await call("POST", "/workspaces", { name: "Another" })).status).toBe(403);
    expect((await call("GET", "/auth/status", undefined, "")).body.canSignUp).toBe(false);
  } finally {
    delete process.env.ALLOW_SIGNUP;
  }
});

const amazonOrder = (orderId: string, status: string, items: [string, number, number?][], more = {}) => ({
  orderId,
  createdTime: new Date(Date.now() + 1000).toISOString(),
  lastUpdatedTime: new Date().toISOString(),
  salesChannel: { channelName: "AMAZON" },
  recipient: { deliveryAddress: { name: "Someone Private", city: "Dubai", countryCode: "AE", phone: "050" } },
  fulfillment: { fulfillmentStatus: status },
  orderItems: items.map(([sellerSku, quantityOrdered, price]) => ({
    orderItemId: "1",
    quantityOrdered,
    product: { sellerSku, title: "Shirt", ...(price && { price: { unitPrice: { amount: String(price), currencyCode: "USD" } } }) },
  })),
  ...more,
});
const keys = { store: "A2VIGQ35RCS4UG", clientId: "client-1", clientSecret: "client-secret-1", refreshToken: "Atzr|a-long-refresh-token" };
async function connected() {
  Object.assign(amazon, { orders: [], pageSize: 100, refuse: "", calls: [], auth: [] });
  const id = (await call("POST", "/marketplaces", { name: "Amazon UAE", channel: "amazon", currency: "USD" })).body.id as string;
  await call("POST", `/marketplaces/${id}/products`, shirt);
  const res = await call("PUT", `/marketplaces/${id}/connection`, { channel: "amazon", ...keys });
  expect(res.status).toBe(200);
  const sync = async () => (await call("POST", `/marketplaces/${id}/connection/sync`)).body;
  const stock = async () =>
    Object.fromEntries((await db.$queryRawUnsafe<{ sku: string; stock: number }[]>(`select sku, stock from variants where marketplace_id = '${id}'`)).map((r) => [r.sku, r.stock]));
  const list = async () => (await call("GET", `/orders?marketplace=${id}`)).body.items;
  return { id, sync, stock, list };
}

test("Amazon orders come in once, take stock and move along", async () => {
  const { sync, stock, list } = await connected();
  amazon.orders = [amazonOrder("111-1", "UNSHIPPED", [["sh-s", 2, 25.5], ["SH-M", 1, 10]]), amazonOrder("111-2", "PENDING", [["SH-S", 1]])];
  expect((await sync()).problems).toEqual([]);
  await sync();
  expect(await list()).toMatchObject([
    { reference: "111-1", status: "new", country: "AE", city: "Dubai", customerName: "", items: [{ sku: "SH-S", quantity: 2, priceCents: 2550 }, { sku: "SH-M" }] },
  ]);
  expect(await stock()).toMatchObject({ "SH-S": 8, "SH-M": 2 });

  amazon.orders = [amazonOrder("111-1", "SHIPPED", [["SH-S", 2, 25.5]], { packages: [{ packageReferenceId: "1", trackingNumber: "T1", packageStatus: { status: "IN_TRANSIT" } }] }), amazonOrder("111-2", "UNSHIPPED", [["SH-S", 1, 20]])];
  await sync();
  expect((await list()).map((o: any) => [o.reference, o.status, o.trackingNumber]).sort()).toEqual([["111-1", "shipped", "T1"], ["111-2", "new", ""]]);
  amazon.orders = [amazonOrder("111-2", "CANCELLED", [["SH-S", 0]]), amazonOrder("111-3", "CANCELLED", [["SH-S", 1, 5]])];
  await sync();
  await sync();
  expect(await stock()).toMatchObject({ "SH-S": 8, "SH-M": 2 });
  expect(await list()).toHaveLength(2);
  const search = amazon.calls.at(-1)!;
  expect(search.origin).toBe("https://sellingpartnerapi-eu.amazon.com");
  expect(search.searchParams.get("marketplaceIds")).toBe("A2VIGQ35RCS4UG");
  expect(amazon.auth.at(-1)).toBe("access");
});

test("Amazon orders from before connecting are left out, and pages are followed", async () => {
  const { sync, stock, list } = await connected();
  amazon.pageSize = 1;
  amazon.orders = [
    amazonOrder("old", "SHIPPED", [["SH-S", 5, 5]], { createdTime: "2026-01-01T00:00:00Z" }),
    amazonOrder("a", "UNSHIPPED", [["SH-S", 1, 5]]),
    { orderId: "odd" },
    amazonOrder("negative", "UNSHIPPED", [["SH-S", 1, -5]]),
    amazonOrder("b", "UNSHIPPED", [["SH-S", 1, 5]]),
  ];
  expect((await sync()).problems.map((p: any) => p.reference).sort()).toEqual(["negative", "odd"]);
  expect((await list()).map((o: any) => o.reference).sort()).toEqual(["a", "b"]);
  expect((await stock())["SH-S"]).toBe(8);
});

test("an Amazon order that doesn't fit is explained and tried again", async () => {
  const { id, sync, stock, list } = await connected();
  const orders = [amazonOrder("x", "UNSHIPPED", [["SH-S", 1, 5], ["NEW", 1, 5]]), amazonOrder("y", "UNSHIPPED", [["SH-M", 4, 5]]), amazonOrder("z", "UNSHIPPED", [["SH-M", 1]])];
  amazon.orders = orders;
  const { problems } = await sync();
  expect(problems.map((p: any) => p.reference).sort()).toEqual(["x", "y", "z"]);
  expect(problems.find((p: any) => p.reference === "x").message).toContain("SKU NEW");
  expect(problems.find((p: any) => p.reference === "y").message).toContain("Only 3 of SH-M");
  // Nothing of a refused order is kept.
  expect(await stock()).toMatchObject({ "SH-S": 10, "SH-M": 3 });

  await call("POST", `/marketplaces/${id}/products`, { name: "New", variants: [{ sku: "new", priceCents: 500, stock: 5 }] });
  // Amazon's search no longer lists them, so each is asked for by its number.
  const real = services.sources.amazon.open;
  services.sources.amazon.open = async (...args) => ({ ...(await real(...args)), async *changes() {} });
  try {
    expect((await sync()).problems.map((p: any) => p.reference).sort()).toEqual(["y", "z"]);
  } finally {
    services.sources.amazon.open = real;
  }
  expect(await list()).toMatchObject([{ reference: "x" }]);
  expect(await stock()).toMatchObject({ "SH-S": 9, new: 4 });
});

test("connecting to Amazon checks the token, hides it and can be undone", async () => {
  const { id, sync } = await connected();
  const path = `/marketplaces/${id}/connection`;
  const { body } = await call("GET", path);
  expect(body).toMatchObject({ connection: { store: "A2VIGQ35RCS4UG", error: "" } });
  expect(JSON.stringify(body)).not.toContain("secret");
  const rows = await db.$queryRawUnsafe<{ secret: string }[]>("select secret from connections");
  expect(String(rows[0]!.secret)).not.toContain("client");
  expect(amazon.login).toMatchObject({ client_id: "client-1", client_secret: "client-secret-1", refresh_token: keys.refreshToken });

  const again = { channel: "amazon", ...keys, refreshToken: "Atzr|another-refresh-token" };
  amazon.refuse = "invalid_grant";
  expect((await call("PUT", path, again)).body.message).toContain("doesn't accept this refresh token");
  expect((await sync()).connection.error).toContain("doesn't accept this refresh token");
  amazon.refuse = "403";
  expect((await call("PUT", path, again)).body.message).toContain("Inventory and Order Tracking");
  amazon.refuse = "";
  const before = (await call("GET", path)).body.connection.importFrom;
  const renewed = (await call("PUT", path, again)).body.connection;
  expect(renewed).toMatchObject({ importFrom: before, error: "" });

  expect((await call("PATCH", `/marketplaces/${id}`, { channel: "noon" })).status).toBe(409);
  expect((await call("DELETE", path)).status).toBe(204);
  expect((await call("GET", path)).body.connection).toBeNull();
  expect((await call("POST", `${path}/sync`)).status).toBe(404);
  expect((await call("PUT", `/marketplaces/${await marketplace("Shop")}/connection`, again)).status).toBe(409);
});

test("Amazon is only checked when it is due", async () => {
  await connected();
  amazon.calls = [];
  await syncDue(db, services);
  await syncDue(db, services);
  expect(amazon.calls).toHaveLength(1);
  await db.$executeRawUnsafe("update connections set checked_at = now() - interval '11 minutes'");
  await syncDue(db, services);
  expect(amazon.calls).toHaveLength(2);
});

test("connecting a new Amazon store adds its marketplace, but only when Amazon agrees", async () => {
  Object.assign(amazon, { orders: [], pageSize: 100, refuse: "403" });
  const before = (await call("GET", "/marketplaces")).body.length;
  expect((await call("POST", "/integrations", { channel: "amazon", ...keys })).status).toBe(400);
  expect((await call("GET", "/marketplaces")).body).toHaveLength(before);
  amazon.refuse = "";
  const { status, body } = await call("POST", "/integrations", { channel: "amazon", ...keys, store: "A17E79C6D8DWNP" });
  expect(status).toBe(201);
  expect((await call("GET", `/marketplaces/${body.id}`)).body).toMatchObject({ name: "Amazon Saudi Arabia", channel: "amazon", currency: "SAR" });
  expect((await call("GET", `/marketplaces/${body.id}/connection`)).body.connection.store).toBe("A17E79C6D8DWNP");
});

test("the server makes its own key once", async () => {
  const file = join(uploads, "secret.key");
  const key = keyFrom(file);
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(keyFrom(file)).toBe(key);
  expect((await stat(file)).mode & 0o777).toBe(0o600);
});

test("sandbox keys are tried with Amazon's own examples, and nothing is kept", async () => {
  const { id, stock } = await connected();
  const path = "/integrations/amazon/sandbox";
  const counts = async () =>
    db.$queryRawUnsafe("select (select count(*) from orders) o, (select count(*) from marketplaces) m, (select count(*) from stock_movements) s, (select sum(next_order_number) from workspaces) n");
  const before = [await counts(), await stock()];
  const { status, body } = await call("POST", path, keys);
  expect(status).toBe(200);
  expect(body).toEqual({
    orders: [
      { reference: "202-7654321-1098765", status: "shipped", units: 1 },
      { reference: "028-1234567-8901234", status: "shipped", units: 2 },
    ],
    // Two products of ten: three units sold, then one more order added and cancelled.
    stock: [20, 17, 16, 17],
    missed: "",
  });
  expect(amazon.calls.at(-1)!.origin).toBe("https://sandbox.sellingpartnerapi-eu.amazon.com");
  const us = (await call("POST", path, { ...keys, store: "ATVPDKIKX0DER" })).body;
  expect(us.orders.map((o: any) => o.reference)).toEqual(["171-2345678-9012345", "114-9876543-1234567"]);
  const australia = (await call("POST", path, { ...keys, store: "A39IBJ37TRP1C6" })).body;
  expect(australia.orders.map((o: any) => o.reference)).toEqual(["250-1234567-8901234"]);
  amazon.refuse = "number";
  expect((await call("POST", path, keys)).body).toMatchObject({ orders: [{ units: 1 }], missed: expect.stringContaining("Invalid Input") });
  expect([await counts(), await stock()]).toEqual(before);
  expect((await call("GET", `/marketplaces/${id}/connection`)).body.connection.error).toBe("");

  amazon.refuse = "400";
  expect((await call("POST", path, keys)).body.message).toContain("Invalid Input");
  amazon.refuse = "";
});

const wooOrder = (id: number, status: string, items: [string, number, string][], more = {}) => ({
  id,
  number: String(id),
  status,
  currency: "USD",
  date_created_gmt: new Date(Date.now() + 1000).toISOString().slice(0, 19),
  billing: { first_name: "Sara", last_name: "Ali", address_1: "1 Main St", city: "Dubai", postcode: "", country: "AE", phone: "050 1", email: "s@x.com" },
  shipping: { first_name: "", last_name: "", address_1: "", city: "", country: "" },
  line_items: items.map(([sku, quantity, total], i) => ({ id: i, name: "Shirt", sku, quantity, total, price: Number(total) / quantity })),
  ...more,
});
const wooKeys = { channel: "wordpress", consumerKey: "ck_abc123", consumerSecret: "cs_def456" };
async function wooShop() {
  Object.assign(woo, { orders: [], products: [], currency: "USD", refuse: undefined, calls: [] });
  const { status, body } = await call("POST", "/integrations", { ...wooKeys, store: " http://www.MyShop.com/wp-admin/index.php " });
  expect(status).toBe(201);
  const id = body.id as string;
  await call("POST", `/marketplaces/${id}/products`, shirt);
  const sync = async () => (await call("POST", `/marketplaces/${id}/connection/sync`)).body;
  const stock = async () =>
    Object.fromEntries((await db.$queryRawUnsafe<{ sku: string; stock: number }[]>(`select sku, stock from variants where marketplace_id = '${id}'`)).map((r) => [r.sku, r.stock]));
  const list = async () => (await call("GET", `/orders?marketplace=${id}`)).body.items;
  return { id, sync, stock, list };
}

test("connecting a WooCommerce shop tries its keys and adds a marketplace", async () => {
  const { id } = await wooShop();
  expect((await call("GET", `/marketplaces/${id}`)).body).toMatchObject({ name: "myshop.com", channel: "wordpress", currency: "USD" });
  const { body } = await call("GET", `/marketplaces/${id}/connection`);
  expect(body.connection.store).toBe("https://www.myshop.com");
  expect(JSON.stringify(body)).not.toMatch(/ck_|cs_/);
  expect(woo.auth).toBe("ck_abc123:cs_def456");

  const path = `/marketplaces/${id}/connection`;
  const put = async (more = {}) => (await call("PUT", path, { ...wooKeys, store: "myshop.com/shop/", ...more })).body.message as string;
  expect(await put({ consumerKey: "cs_wrong" })).toContain("starts with ck_");
  expect(await put({ store: "nothing" })).toContain("web address");
  woo.refuse = { status: 401, headers: {}, text: '{"code":"woocommerce_rest_cannot_view"}' };
  expect(await put()).toContain("doesn't accept these keys");
  woo.refuse = { status: 301, headers: { location: "https://other.com/wp-json/x" }, text: "" };
  expect(await put()).toContain("https://other.com");
  woo.refuse = { status: 404, headers: {}, text: "<html>" };
  expect(await put()).toContain("no WooCommerce");
  woo.refuse = undefined;
  woo.currency = "KWD";
  expect(await put()).toContain("KWD");
  // Keys for one kind of store don't fit another.
  expect((await call("PUT", path, { channel: "amazon", ...keys })).status).toBe(409);
});

test("WooCommerce orders come in once paid, take stock and move along", async () => {
  const { sync, stock, list } = await wooShop();
  woo.orders = [
    wooOrder(11, "processing", [["sh-s", 2, "30.00"]]),
    wooOrder(12, "on-hold", [["SH-S", 1, "20.00"]]),
    wooOrder(13, "completed", [["SH-M", 1, "10.00"]], { shipping: { first_name: "Omar", last_name: "", address_1: "2 Side St", address_2: "Flat 3", city: "Abu Dhabi", country: "AE" } }),
    wooOrder(14, "failed", [["SH-S", 1, "20.00"]]),
    wooOrder(15, "processing", [["SH-S", 1, "20.00"]], { date_created_gmt: "2026-01-01T00:00:00" }),
  ];
  expect((await sync()).problems).toEqual([]);
  await sync();
  const orders = await list();
  expect(orders).toHaveLength(2);
  expect(orders.find((o: any) => o.reference === "11")).toMatchObject({
    status: "new", customerName: "Sara Ali", customerPhone: "050 1", country: "AE", city: "Dubai", address: "1 Main St",
    items: [{ sku: "SH-S", quantity: 2, priceCents: 1500 }],
  });
  expect(orders.find((o: any) => o.reference === "13")).toMatchObject({ status: "delivered", customerName: "Omar", city: "Abu Dhabi", address: "2 Side St, Flat 3" });
  expect(await stock()).toMatchObject({ "SH-S": 8, "SH-M": 2 });

  woo.orders = [wooOrder(11, "refunded", [["SH-S", 2, "30.00"]]), wooOrder(12, "processing", [["SH-S", 1, "20.00"]]), wooOrder(13, "refunded", [["SH-M", 1, "10.00"]])];
  await sync();
  expect(Object.fromEntries((await list()).map((o: any) => [o.reference, o.status]))).toEqual({ 11: "cancelled", 12: "new", 13: "delivered" });
  expect(await stock()).toMatchObject({ "SH-S": 9, "SH-M": 2 });
  const search = woo.calls.findLast((u) => u.searchParams.has("modified_after"))!;
  expect(search.href).toContain("https://www.myshop.com/wp-json/wc/v3/orders?modified_after=20");
  expect(search.searchParams.get("dates_are_gmt")).toBe("true");
});

test("every page of WooCommerce orders is read, and problems clear up", async () => {
  const { sync, stock, list } = await wooShop();
  woo.orders = Array.from({ length: 101 }, (_, i) => wooOrder(i + 1, "failed", [["SH-S", 1, "5"]]));
  woo.orders[100] = wooOrder(101, "processing", [["SH-S", 1, "5"]]);
  woo.orders[0] = wooOrder(1, "processing", [["", 1, "5"]]);
  woo.orders[1] = wooOrder(2, "processing", [["NOPE", 1, "5"]]);
  woo.orders[2] = { id: 3, status: "processing" };
  const { problems } = await sync();
  expect((await list()).map((o: any) => o.reference)).toEqual(["101"]);
  expect(Object.fromEntries(problems.map((p: any) => [p.reference, p.message]))).toMatchObject({
    1: expect.stringContaining("Shirt has no SKU"),
    2: expect.stringContaining("SKU NOPE"),
    3: expect.stringContaining("can't read"),
  });
  // Deleted from the shop, so there is nothing left to add.
  woo.orders = [];
  expect((await sync()).problems).toEqual([]);
  expect((await stock())["SH-S"]).toBe(9);
  woo.refuse = { status: 500, headers: {}, text: "" };
  expect((await sync()).connection.error).toContain("(500)");
  woo.refuse = undefined;
});

const wooProduct = (id: number, sku: string, stock: number | null, more = {}) => ({
  id, name: `Product ${id}`, type: "simple", status: "publish", description: "", sku, price: "20.00", regular_price: "25.00",
  manage_stock: stock !== null, stock_quantity: stock, attributes: [], images: [], categories: [], ...more,
});
const variation = (id: number, sku: string, size: string, stock: number, more = {}) => ({
  id, sku, price: "30", manage_stock: true, stock_quantity: stock, attributes: [{ id: 4, name: "Size", option: size }], ...more,
});

test("products come in from a WooCommerce shop with their variations, prices and stock", async () => {
  const { id, stock } = await wooShop();
  const load = async (after?: string, update = false) => (await call("POST", `/marketplaces/${id}/connection/products`, { after, update })).body;
  const size = { id: 4, name: "Size", variation: true, options: ["S", "M"] };
  woo.products = [
    wooProduct(1, "MUG", 7, {
      name: "Mug &amp; Saucer", description: "<p>Holds 300&nbsp;ml.</p><ul><li>Blue</li></ul><script>x()</script>", status: "draft",
      images: [{ src: "https://myshop.com/mug.jpg" }, { src: "" }], categories: [{ name: "Kitchen" }], brands: [{ name: "Nova" }],
    }),
    wooProduct(2, "TEE", null, {
      type: "variable", price: "", attributes: [size, { id: 9, name: "Care", variation: false, options: ["Wash"] }],
      rows: [variation(21, "TEE-S", "S", 4), variation(22, "TEE-M", "M", -2), variation(23, "TEE", "L", 1), variation(24, "TEE", "XL", 1)],
    }),
    wooProduct(3, "SH-S", 99),
    wooProduct(4, "LOOSE", null),
    wooProduct(5, "", 3),
    wooProduct(6, "FREE", 3, { price: "" }),
    wooProduct(7, "SET", null, { type: "grouped" }),
    { id: 8, name: "Odd" },
    wooProduct(9, "SHARED", 12, { type: "variable", attributes: [size], rows: [variation(91, "SHARED-S", "S", 12, { manage_stock: "parent" }), variation(92, "SHARED-M", "", 12, { manage_stock: "parent", attributes: [] })] }),
    wooProduct(10, "BIG", 1, { type: "variable", attributes: [size, { ...size, id: 5, name: "A" }, { ...size, id: 6, name: "B" }, { ...size, id: 7, name: "C" }], rows: [variation(101, "BIG-S", "S", 1)] }),
    wooProduct(11, "LAST", 1, { type: "variable", attributes: [{ id: 2, name: "Colour", variation: true }], rows: [variation(111, "LAST", "", 1, { attributes: [{ id: 2, name: "Colour", option: "Navy" }] })] }),
  ];
  const first = await load();
  expect(first).toMatchObject({ added: 6, updated: 0, kept: 1, uncounted: ["LOOSE", "SHARED-S", "SHARED-M"], read: 10, next: "2", total: 11 });
  expect(Object.fromEntries(first.skipped.map((s: any) => [s.name, s.message]))).toEqual({
    "Product 2": expect.stringContaining("2 variations share the SKU TEE"),
    "Product 5": expect.stringContaining("no SKU"),
    "Product 6": "FREE has no price in the shop.",
    "Product 7": expect.stringContaining("groups other products"),
    Odd: expect.stringContaining("can't read"),
    "Product 10": "A product can have up to 3 options.",
  });
  const last = await load("2");
  expect(last).toMatchObject({ added: 1, read: 1 });
  expect(last.next).toBeUndefined();
  expect((await call("POST", `/marketplaces/${id}/connection/products`, { after: "x", update: false })).status).toBe(400);
  expect(await stock()).toMatchObject({ "SH-S": 10, "SH-M": 3, MUG: 7, "TEE-S": 4, "TEE-M": 0, LOOSE: 0, "SHARED-S": 0, "SHARED-M": 0, LAST: 1 });
  const { items } = (await call("GET", `/products?marketplace=${id}&pageSize=100`)).body;
  const named = (name: string) => items.find((p: any) => p.name === name);
  expect(named("Mug & Saucer")).toMatchObject({
    description: "Holds 300 ml.\nBlue", status: "draft", category: "Kitchen", brand: "Nova", images: ["https://myshop.com/mug.jpg"],
    variants: [{ priceCents: 2000, currency: "USD", options: {} }],
  });
  expect(named("Product 2")).toMatchObject({ optionNames: ["Size"], variants: [{ options: { Size: "S" }, priceCents: 3000 }, { options: { Size: "M" } }] });
  expect(named("Product 9").variants.map((v: any) => v.options.Size)).toEqual(["S", "Any"]);

  expect(named("Product 11")).toMatchObject({ colorOption: "Colour", variants: [{ sku: "LAST", stock: 1, options: { Colour: "Navy" } }] });

  // Again: nothing twice, and a new variation joins its product. With `update` the shop's price and stock win.
  woo.products = [wooProduct(1, "mug", 5, { price: "22.5" }), wooProduct(2, "TEE", null, { type: "variable", attributes: [size], rows: [variation(21, "TEE-S", "S", 4), variation(25, "TEE-XL", "XL", 2)] }), wooProduct(4, "LOOSE", null)];
  expect(await load()).toMatchObject({ added: 1, updated: 0, kept: 3, skipped: [] });
  expect(await load(undefined, true)).toMatchObject({ added: 0, updated: 1, kept: 3 });
  expect(await stock()).toMatchObject({ MUG: 5, "TEE-S": 4, "TEE-XL": 2 });
  const mug = named("Mug & Saucer");
  expect((await call("GET", `/products/${mug.id}`)).body).toMatchObject({ name: "Mug & Saucer", variants: [{ priceCents: 2250 }] });
  expect((await call("GET", `/products/${mug.id}/movements`)).body[0]).toMatchObject({ delta: -2, reason: "correction" });
  expect((await call("GET", `/products?marketplace=${id}&q=product 2`)).body.items[0].variants).toHaveLength(3);
  expect(woo.calls.every((u) => !u.pathname.includes("batch"))).toBe(true);
});

test("orders the shop already took out of its stock aren't taken out twice", async () => {
  const { id, sync, stock } = await wooShop();
  const load = async (update = false) => (await call("POST", `/marketplaces/${id}/connection/products`, { update })).body;
  // The shop had 10. One paid order, one waiting for its bank transfer, and one unpaid that holds nothing.
  woo.orders = [
    wooOrder(1, "processing", [["MUG", 2, "40"]]),
    wooOrder(2, "on-hold", [["MUG", 1, "20"]]),
    wooOrder(3, "pending", [["MUG", 4, "80"]]),
    wooOrder(4, "processing", [["MUG", 5, "100"]], { date_created_gmt: "2026-01-01T00:00:00" }),
  ];
  woo.products = [wooProduct(1, "MUG", 7)];
  expect((await sync()).problems).toHaveLength(1);
  await load();
  expect(await stock()).toMatchObject({ MUG: 10 });
  expect((await sync()).problems).toEqual([]);
  expect(await stock()).toMatchObject({ MUG: 8 });
  woo.orders[1].status = "processing";
  await sync();
  expect(await stock()).toMatchObject({ MUG: 7 });
  await load(true);
  expect(await stock()).toMatchObject({ MUG: 7 });

  // Cancelled in the shop, which put the units back, but not seen here yet.
  woo.orders[0].status = "cancelled";
  woo.products = [wooProduct(1, "MUG", 9)];
  await load(true);
  expect(await stock()).toMatchObject({ MUG: 7 });
  await sync();
  expect(await stock()).toMatchObject({ MUG: 9 });
});

test("products can't be brought in without the right, the keys, or a kind of store that has them", async () => {
  const body = { update: false };
  const shop = await wooShop();
  const path = `/marketplaces/${shop.id}/connection/products`;
  woo.refuse = { status: 401, headers: {}, text: '{"code":"woocommerce_rest_cannot_view"}' };
  expect((await call("POST", path, body)).body.message).toContain("doesn't accept these keys");
  woo.refuse = undefined;
  // A failure doesn't leave it locked.
  expect((await call("POST", path, body)).status).toBe(200);
  const { as: connector } = await member("connector@example.com", ["marketplaces.manage"]);
  expect((await call("POST", path, body, connector)).status).toBe(403);
  const { as: adder } = await member("adder@example.com", ["marketplaces.manage", "products.manage"]);
  expect((await call("POST", path, body, adder)).status).toBe(200);
  expect((await call("POST", path, { ...body, update: true }, adder)).status).toBe(403);
  expect((await call("POST", `/marketplaces/${await marketplace("Other")}/connection/products`, body)).status).toBe(404);
  const { id } = await connected();
  expect((await call("POST", `/marketplaces/${id}/connection/products`, body)).body.message).toContain("this kind of store");
});

const usd = (amount: number) => ({ shopMoney: { amount: amount.toFixed(2), currencyCode: "USD" } });
const item = (sku: string, quantity: number, price: number, more = {}) => ({
  sku, name: `Item ${sku}`, quantity, currentQuantity: quantity, isGiftCard: false,
  discountedUnitPriceAfterAllDiscountsSet: usd(price), taxLines: [], ...more,
});
const shopifyOrder = (n: number, items: object[], more = {}) => ({
  id: `gid://shopify/Order/${n}`, name: `#${n}`, createdAt: "2099-01-01T00:00:00Z", updatedAt: "2099", cancelledAt: null,
  displayFinancialStatus: "PAID", displayFulfillmentStatus: "UNFULFILLED", taxesIncluded: false, phone: "+971500000000",
  shippingAddress: { name: "Sara Ali", phone: null, company: null, address1: "1 Main St", address2: null, city: "Dubai", province: "Dubai", zip: null, countryCodeV2: "AE" },
  billingAddress: null, fulfillments: [], lineItems: items, ...more,
});
const parcel = (displayStatus: string, number: string, status = "SUCCESS") => ({ status, displayStatus, trackingInfo: [{ number }] });
const shopifyKeys = { channel: "shopify", clientId: "id", clientSecret: "secret", store: "https://admin.shopify.com/store/My-Store/orders" };
async function shopifyStore() {
  Object.assign(shopify, { orders: [], products: [], currency: "USD", scope: "read_orders,write_products,read_inventory", refuse: undefined, once: [], asked: [], logins: [], paused: [] });
  const { status, body } = await call("POST", "/integrations", shopifyKeys);
  expect(status).toBe(201);
  await call("POST", `/marketplaces/${body.id}/products`, shirt);
  return {
    id: body.id as string,
    sync: async () => (await call("POST", `/marketplaces/${body.id}/connection/sync`)).body,
    load: async (after?: string, update = false) => (await call("POST", `/marketplaces/${body.id}/connection/products`, { after, update })).body,
    list: async () => (await call("GET", `/orders?marketplaces=${body.id}&pageSize=100`)).body.items as any[],
    stock: async () => Object.fromEntries((await db.variant.findMany({ where: { marketplaceId: body.id } })).map((v) => [v.sku, v.stock])),
  };
}

test("a Shopify store is connected with the keys of its own app", async () => {
  const { id } = await shopifyStore();
  expect((await call("GET", `/marketplaces/${id}`)).body).toMatchObject({ name: "My Store", channel: "shopify", currency: "USD" });
  const { body: state } = await call("GET", `/marketplaces/${id}/connection`);
  expect(state.connection).toMatchObject({ store: "my-store.myshopify.com" });
  expect(JSON.stringify(state)).not.toContain("secret");
  expect(shopify.logins).toEqual([{ grant_type: "client_credentials", client_id: "id", client_secret: "secret" }]);

  const said = async (more: object) => (await call("PUT", `/marketplaces/${id}/connection`, { ...shopifyKeys, ...more })).body.message;
  for (const store of ["mystore.com", "evil.com/x.myshopify.com", "a.b.myshopify.com", "x.myshopify.com.evil.com", "admin.shopify.com", "x@evil.com"]) {
    expect([store, await said({ store })]).toEqual([store, expect.stringContaining(".myshopify.com")]);
  }
  for (const [body, message] of [
    ["Oauth error shop_not_permitted: Client credentials cannot be performed on this shop.", "different Shopify accounts"],
    ["Oauth error app_not_installed: The application is not installed on this shop.", "isn't installed"],
    ["Oauth error application_cannot_be_found", "doesn't accept this client ID"],
  ] as const) {
    shopify.refuse = new Response(body, { status: 400 });
    expect(await said({})).toContain(message);
  }
  shopify.refuse = new Response("", { status: 302, headers: { location: "https://evil.com" } });
  expect(await said({})).toContain("no Shopify store at this address");
  shopify.refuse = undefined;
  shopify.scope = "read_products";
  expect(await said({})).toContain("read_orders, read_inventory");
  shopify.scope = "read_orders,read_products,read_inventory";
  shopify.once = [new Response(JSON.stringify({ data: { orders: null }, errors: [{ message: "This app is not approved to access the Order object.", extensions: { code: "ACCESS_DENIED" } }] }))];
  expect(await said({})).toContain("protected customer data");
  shopify.currency = "XOF";
  expect(await said({})).toContain("XOF");
});

test("orders come in from Shopify and follow what happens to them", async () => {
  const { sync, stock, list } = await shopifyStore();
  const vat = { taxLines: [{ priceSet: usd(2) }] };
  shopify.orders = [
    shopifyOrder(1001, [item("sh-s", 2, 21, vat), item("", 1, 50, { isGiftCard: true })], { taxesIncluded: true }),
    // Cash on delivery isn't paid yet.
    shopifyOrder(1002, [item("SH-S", 1, 20)], { displayFinancialStatus: "PENDING", shippingAddress: null }),
    shopifyOrder(1003, [item("SH-M", 2, 10, { currentQuantity: 1 })], { displayFulfillmentStatus: "FULFILLED", fulfillments: [parcel("DELIVERED", "T1"), parcel("CANCELED", "T0", "CANCELLED")] }),
    shopifyOrder(1004, [item("SH-S", 1, 20)], { cancelledAt: "2099-01-02T00:00:00Z" }),
    shopifyOrder(1005, [item("SH-S", 1, 20)], { displayFinancialStatus: "VOIDED" }),
    shopifyOrder(1006, [item("SH-S", 1, 20, { currentQuantity: 0 })], { displayFinancialStatus: "REFUNDED" }),
    shopifyOrder(1007, [item("SH-S", 1, 20)], { createdAt: "2026-01-01T00:00:00Z" }),
    shopifyOrder(1008, [item("NOPE", 1, 20)]),
    { name: "#1009" },
  ].map((o) => ({ updatedAt: "2099", ...o }));
  // Busy at first, then a customer's phone it may not show.
  shopify.once = [
    new Response(JSON.stringify({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }], extensions: { cost: { requestedQueryCost: 500, throttleStatus: { currentlyAvailable: 200, restoreRate: 100 } } } })),
  ];
  const { problems, connection } = await sync();
  expect(connection.error).toBe("");
  expect(shopify.paused).toEqual([3000]);
  expect(problems.map((p: any) => p.reference)).toEqual(["#1008", "#1009"]);
  expect(await stock()).toMatchObject({ "SH-S": 7, "SH-M": 2 });
  const orders = Object.fromEntries((await list()).map((o) => [o.reference, o]));
  expect(Object.keys(orders).sort()).toEqual(["#1001", "#1002", "#1003"]);
  expect(orders["#1001"]).toMatchObject({ status: "new", customerName: "Sara Ali", customerPhone: "+971500000000", city: "Dubai", country: "AE" });
  // The tax of both units is taken off: 21 - 2 / 2.
  expect((await call("GET", `/orders/${orders["#1001"].id}`)).body.items).toMatchObject([{ quantity: 2, priceCents: 2000 }]);
  expect(orders["#1003"]).toMatchObject({ status: "delivered", trackingNumber: "T1" });

  // One is sent, one is refunded before it was, and the missing product turns up. A name that only starts alike isn't it.
  Object.assign(shopify.orders[0], { displayFulfillmentStatus: "FULFILLED", fulfillments: [parcel("IN_TRANSIT", "T2")] });
  Object.assign(shopify.orders[1], { displayFinancialStatus: "REFUNDED", lineItems: [item("SH-S", 1, 20, { currentQuantity: 0 })] });
  shopify.orders[7].updatedAt = "2000";
  shopify.orders[7].lineItems = [item("SH-M", 1, 20)];
  shopify.orders.unshift(shopifyOrder(10080, [item("SH-M", 1, 20)], { updatedAt: "2000" }));
  shopify.orders.pop();
  expect((await sync()).problems).toEqual([]);
  expect((await list()).map((o) => [o.reference, o.status]).sort()).toEqual([["#1001", "shipped"], ["#1002", "cancelled"], ["#1003", "delivered"], ["#1008", "new"]]);
  expect(await stock()).toMatchObject({ "SH-S": 8, "SH-M": 1 });

  // It signed in once for all of this, and only ever asked.
  expect(shopify.logins).toHaveLength(1);
  expect(shopify.asked.every((a) => a.query.startsWith("query "))).toBe(true);
  // A pass that was withdrawn is replaced, and other trouble is told.
  shopify.once = [new Response("", { status: 401 })];
  expect((await sync()).connection.error).toBe("");
  expect(shopify.logins).toHaveLength(2);
  shopify.once = [new Response(JSON.stringify({ data: { orders: null }, errors: [{ message: "Internal", extensions: { code: "INTERNAL_SERVER_ERROR" } }] }))];
  expect((await sync()).connection.error).toContain("INTERNAL_SERVER_ERROR");
});

test("a Shopify store can have many orders, with many items each", async () => {
  const { sync, stock, list } = await shopifyStore();
  shopify.orders = Array.from({ length: 51 }, (_, i) => shopifyOrder(i + 1, [item("SH-S", 1, 5)], { cancelledAt: i < 50 ? "2099-01-02T00:00:00Z" : null }));
  shopify.orders[50].lineItems = [...Array.from({ length: 111 }, (_, i) => item("", 1, 5, { isGiftCard: true })), item("SH-S", 3, 5)];
  expect((await sync()).problems).toEqual([]);
  expect((await list()).map((o) => o.reference)).toEqual(["#51"]);
  expect(await stock()).toMatchObject({ "SH-S": 7 });
});

test("products come in from Shopify with their costs, and no order counts twice", async () => {
  const { id, sync, load, stock } = await shopifyStore();
  const variant = (sku: string, stock: number | null, options: [string, string][] = [["Title", "Default Title"]], more = {}) => ({
    sku, price: "20.00", inventoryQuantity: stock ?? 0, barcodes: { nodes: [{ value: "629100" }] }, selectedOptions: options.map(([name, value]) => ({ name, value })),
    inventoryItem: { tracked: stock !== null, unitCost: { amount: "7.5" } }, ...more,
  });
  const product = (n: number, variants: object[], more = {}) => ({
    id: `p${n}`, title: `Product ${n}`, descriptionHtml: "<p>Soft &amp; warm</p>", vendor: "Nova", productType: "", status: "ACTIVE", isGiftCard: false,
    hasOnlyDefaultVariant: true, hasVariantsThatRequiresComponents: false, category: { name: "Mugs" }, options: [{ name: "Title" }],
    media: { nodes: [{ image: { url: "https://cdn.shopify.com/mug.jpg" } }, {}] }, variants, ...more,
  });
  const color = { hasOnlyDefaultVariant: false, options: [{ name: "Color" }] };
  shopify.products = [
    product(1, [variant("MUG", 6)]),
    product(2, Array.from({ length: 111 }, (_, i) => variant(`TEE-${i}`, 1, [["Color", `No. ${i}`]])), { ...color, status: "DRAFT" }),
    product(3, Array.from({ length: 205 }, (_, i) => variant(`BIG-${i}`, 1, [["Color", `No. ${i}`]])), color),
    product(4, [variant("GIFT", null)], { isGiftCard: true }),
    product(5, [variant("SET", 1)], { hasVariantsThatRequiresComponents: true }),
    product(6, [variant("FREE", null)]),
    { id: "p7", title: "Odd" },
    ...Array.from({ length: 14 }, (_, i) => product(10 + i, [variant(`MORE-${i}`, 2)])),
  ];
  // Shopify had 10 mugs. It took 4 out for these, and nothing for the cancelled one.
  shopify.orders = [
    shopifyOrder(1, [item("MUG", 3, 20)], { displayFinancialStatus: "PENDING" }),
    shopifyOrder(2, [item("MUG", 1, 20)], { displayFinancialStatus: "VOIDED" }),
    shopifyOrder(3, [item("MUG", 5, 20)], { cancelledAt: "2099-01-02T00:00:00Z" }),
  ];
  const first = await load();
  expect(first).toMatchObject({ added: 126, uncounted: ["FREE"], read: 20, total: 21 });
  expect(first.skipped.map((s: any) => [s.name, s.message])).toEqual([
    ["Product 3", expect.stringContaining("more than 200")],
    ["Product 4", expect.stringContaining("gift card")],
    ["Product 5", expect.stringContaining("bundle")],
    ["Odd", expect.stringContaining("can't read")],
  ]);
  const last = await load(first.next);
  expect(last).toMatchObject({ added: 1, read: 1 });
  expect(last.next).toBeUndefined();
  expect(await stock()).toMatchObject({ MUG: 10, "TEE-110": 1, FREE: 0, "MORE-13": 2 });
  await sync();
  expect(await stock()).toMatchObject({ MUG: 7 });

  const { items } = (await call("GET", `/products?marketplace=${id}&pageSize=100`)).body;
  const named = (name: string) => items.find((p: any) => p.name === name);
  expect(named("Product 1")).toMatchObject({
    description: "Soft & warm", brand: "Nova", category: "Mugs", status: "active", optionNames: [], images: ["https://cdn.shopify.com/mug.jpg"],
    variants: [{ priceCents: 2000, costCents: 750, barcode: "629100" }],
  });
  expect(named("Product 2")).toMatchObject({ status: "draft", colorOption: "Color" });

  // Cancelled there and put back, not yet seen here. All of its units count, though none are left on it.
  Object.assign(shopify.orders[0], { cancelledAt: "2099-01-03T00:00:00Z", lineItems: [item("MUG", 3, 20, { currentQuantity: 0 })] });
  shopify.products = [product(1, [variant("MUG", 9)])];
  await load(undefined, true);
  await sync();
  expect(await stock()).toMatchObject({ MUG: 10 });
});

const noonOffer = (country_code: string, amount: number | null, active_net_stock: number, is_active = true) => ({
  offer_code: "x", country_code, business_model: "noon", is_active, active_net_stock, live_status: is_active, offer_issues: [],
  price: amount === null ? null : { amount, currency: { ae: "AED", sa: "SAR" }[country_code] },
});
const noonProduct = (title: string, ...offers: object[]) => ({ partner_sku: "", sku: "Z1", title, brand: "Nova", offers });

test("Noon prices and stock come in for the SKUs asked for", async () => {
  Object.assign(noon, { offers: {}, once: [], logins: 0, calls: [], paused: [] });
  const file = { key_id: "key-1", private_key: noonPair.privateKey, project_code: "PRJ1", channel_identifier: "c" };
  const keys = { channel: "noon", store: "ae", keyFile: JSON.stringify(file) };
  const said = async (more: object) => (await call("POST", "/integrations", { ...keys, ...more })).body.message;
  for (const keyFile of ["", "{}", "not json", JSON.stringify({ ...file, private_key: "nonsense" })]) expect(await said({ keyFile })).toContain("isn't a key file");
  expect(await said({ keyFile: JSON.stringify({ ...file, key_id: "old" }) })).toContain("doesn't accept this key file");
  noon.once = [403];
  expect(await said({})).toContain("Give its service account a role");

  const { status, body } = await call("POST", "/integrations", keys);
  expect(status).toBe(201);
  const path = `/marketplaces/${body.id}/connection`;
  expect((await call("GET", `/marketplaces/${body.id}`)).body).toMatchObject({ name: "Noon UAE", channel: "noon", currency: "AED" });
  expect(JSON.stringify((await call("GET", path)).body)).not.toMatch(/PRIVATE|key-1|PRJ1/);
  const { secret } = await db.connection.findUniqueOrThrow({ where: { marketplaceId: body.id } });
  expect(secret).not.toContain("PRIVATE");

  const load = async (more: object) => (await call("POST", `${path}/products`, { update: false, ...more })).body;
  noon.offers = {
    "MUG 1/A": noonProduct("Mug", noonOffer("sa", 90, 3), noonOffer("ae", 49.95, 12)),
    OFF: noonProduct("Lamp", noonOffer("ae", 30, 0, false)),
    EMPTY: noonProduct("Vase", noonOffer("ae", 30, 0)),
    SAUDI: noonProduct("Rug", noonOffer("sa", 90, 3)),
    UNPRICED: noonProduct("Pen", noonOffer("ae", null, 3)),
    ODD: { title: 5 },
    ...Object.fromEntries(Array.from({ length: 18 }, (_, i) => [`N-${i}`, noonProduct(`Item ${i}`, noonOffer("ae", 5, 1))])),
  };
  const skus = [" MUG 1/A ", "mug 1/a", "OFF", "EMPTY", "SAUDI", "UNPRICED", "ODD", "GONE", ...Array.from({ length: 18 }, (_, i) => `N-${i}`)];
  // Busy at first. The session from connecting is still good, until Noon says it isn't.
  noon.once = [429, 401];
  const first = await load({ skus });
  expect(noon.paused).toEqual([2000]);
  expect(first).toMatchObject({ added: 16, uncounted: ["OFF"], read: 20, next: "20", total: 25 });
  expect(Object.fromEntries(first.skipped.map((s: any) => [s.name, s.message]))).toEqual({
    SAUDI: "It isn't offered on Noon UAE.",
    Pen: "UNPRICED has no price in the shop.",
    ODD: expect.stringContaining("can't read"),
    GONE: expect.stringContaining("no product with this SKU"),
  });
  const last = await load({ skus, after: first.next });
  expect(last).toMatchObject({ added: 5, read: 5 });
  expect(last.next).toBeUndefined();
  const { items } = (await call("GET", `/products?marketplace=${body.id}&pageSize=100`)).body;
  const named = (name: string) => items.find((p: any) => p.name === name);
  expect(named("Mug")).toMatchObject({ brand: "Nova", status: "active", variants: [{ sku: "MUG 1/A", priceCents: 4995, currency: "AED", stock: 12 }] });
  expect(named("Lamp")).toMatchObject({ status: "draft", variants: [{ stock: 0 }] });

  // Those already here are looked up by themselves. One that is switched off keeps the stock counted here.
  await call("POST", `/variants/${named("Lamp").variants[0].id}/stock`, { delta: 4, reason: "received" });
  noon.offers["MUG 1/A"] = noonProduct("Mug", noonOffer("ae", 45, 9));
  delete noon.offers["N-0"];
  const again = await load({ update: true });
  expect(again).toMatchObject({ added: 0, updated: 1, read: 20, total: 21, next: "20" });
  expect(again.skipped).toEqual([{ name: "N-0", message: expect.stringContaining("no product with this SKU") }]);
  const stock = Object.fromEntries((await db.variant.findMany({ where: { marketplaceId: body.id } })).map((v) => [v.sku, [v.stock, v.priceCents]]));
  expect(stock).toMatchObject({ "MUG 1/A": [9, 4500], OFF: [4, 3000], "N-0": [1, 500] });
  expect((await call("GET", `/products/${named("Mug").id}/movements`)).body[0]).toMatchObject({ delta: -3, note: "Set to Noon's stock" });
  expect((await load({ skus: [] }))).toMatchObject({ read: 0, total: 0, added: 0 });

  // It has no orders to check, so nothing tries to.
  expect((await call("POST", `${path}/sync`)).status).toBe(409);
  const { connection } = (await call("GET", path)).body;
  expect(connection).toMatchObject({ store: "ae", error: "" });
  expect(connection.checkedAt).toBeTruthy();
  await db.connection.updateMany({ where: { marketplaceId: body.id }, data: { checkedAt: null } });
  await syncDue(db, services);
  expect((await call("GET", path)).body.connection).toMatchObject({ checkedAt: null, error: "" });
  expect(noon.calls.every((p) => p.startsWith("/offer/v1/product/"))).toBe(true);
});

const siteOrder = (n: number | string, status: string, items: [string, number, unknown][], more = {}) => ({
  reference: n, placed_at: "2099-01-01T04:00:00+04:00", status, currency: "usd", tracking_number: null,
  customer: { name: "Sara Ali", phone: null, address: "1 Main St", city: "Dubai", country: "ae" },
  items: items.map(([sku, quantity, price]) => ({ sku, name: "Shirt", quantity, price })), ...more,
});
test("a website of one's own is read when it follows the instructions", async () => {
  Object.assign(site, { orders: [], products: [], store: { name: "My Shop", currency: "usd" }, size: 2, open: false, answer: undefined, calls: [] });
  const keys = { channel: "website", store: "myshop.com/stoklix.php?v=2#x", key: "a-long-enough-key-123" };
  const said = async (more: object = {}) => (await call("POST", "/integrations", { ...keys, ...more })).body.message as string;
  expect(await said({ store: "http://myshop.com/x" })).toContain("starts with https");
  expect(await said({ key: "short" })).toContain("at least 20");
  expect(await said({ key: "another-long-enough-key" })).toContain("doesn't accept this key");
  for (const [answer, message] of [
    [{ status: 302, headers: { location: "/login?a=b" }, text: "" }, "forwards to https://myshop.com/login."],
    [{ status: 404, headers: {}, text: "" }, "nothing at this address"],
    [{ status: 500, headers: {}, text: "" }, "error (500) for list=store"],
    [{ status: 200, headers: {}, text: "<html>" }, "isn't JSON"],
    [{ status: 200, headers: {}, text: '{"name":"x"}' }, "list=store isn't as described. currency"],
  ] as const) {
    site.answer = answer;
    expect(await said()).toContain(message);
  }
  site.answer = undefined;
  site.orders = [{ ...siteOrder(1, "paid", []) }];
  expect(await said()).toContain("status:");
  site.orders = [];
  site.products = [{ name: "Mug", variants: [{ sku: "MUG", price: "AED 5" }] }];
  expect(await said()).toContain("variants.0.price: ");
  site.products = [];
  site.open = true;
  expect(await said()).toContain("anyone could read your orders");
  site.open = false;

  const { status, body } = await call("POST", "/integrations", keys);
  expect(status).toBe(201);
  expect((await call("GET", `/marketplaces/${body.id}`)).body).toMatchObject({ name: "My Shop", channel: "website", currency: "USD" });
  const path = `/marketplaces/${body.id}/connection`;
  expect((await call("GET", path)).body.connection.store).toBe("https://myshop.com/stoklix.php?v=2");
  expect(site.calls.at(-1)!.searchParams.get("v")).toBe("2");
  const sync = async () => (await call("POST", `${path}/sync`)).body;
  const load = async (more = {}) => (await call("POST", `${path}/products`, { update: false, ...more })).body;
  const stock = async () => Object.fromEntries((await db.variant.findMany({ where: { marketplaceId: body.id } })).map((v) => [v.sku, v.stock]));

  // The website had 10 mugs and took 3 out: 2 for one order that is here as a problem, 1 for one not seen yet.
  site.orders = [siteOrder(1, "new", [["MUG", 2, 20]], { changed: "2000" })];
  site.orders[0].changed = "9";
  expect((await sync()).problems).toMatchObject([{ reference: "1" }]);
  site.orders[0].changed = "2000";
  site.orders.push(
    siteOrder("A-2", "shipped", [["mug", 1, "19.99"]], { tracking_number: "T1" }),
    siteOrder(3, "waiting", [["MUG", 4, 20]]),
    siteOrder(4, "new", [["MUG", -1, 20]]),
  );
  site.products = [
    { name: "Mug", description: "<b>Blue</b>", images: null, variants: [{ sku: "MUG", price: 20, cost: "8.5", stock: 7 }] },
    { name: "Shirt", variants: [{ sku: "T-S", options: { Size: "S", Colour: "Navy" }, price: 5, stock: 3 }, { sku: 77, options: { size: "M" }, price: 5, stock: null }] },
    { name: "Bad", variants: [] },
    { name: "Vase", status: "draft", variants: [{ sku: "", price: 5 }] },
  ];
  const first = await load();
  expect(first).toMatchObject({ added: 3, uncounted: ["77"], read: 2, next: "2", total: 4 });
  const last = await load({ after: "2" });
  expect(last).toMatchObject({ added: 0, skipped: [{ name: "Bad", message: expect.stringContaining("variants:") }, { name: "Vase" }] });
  expect(last.next).toBeUndefined();
  expect(await stock()).toEqual({ MUG: 10, "T-S": 3, 77: 0 });
  const { items } = (await call("GET", `/products?marketplace=${body.id}`)).body;
  expect(items.find((p: any) => p.name === "Mug")).toMatchObject({ description: "Blue", variants: [{ priceCents: 2000, costCents: 850 }] });
  expect(items.find((p: any) => p.name === "Shirt")).toMatchObject({ colorOption: "Colour", variants: [{ options: { Size: "S", Colour: "Navy" } }, { options: { Size: "M", Colour: "Any" } }] });

  const { problems } = await sync();
  expect(problems).toEqual([{ reference: "4", message: expect.stringContaining("items.0.quantity") }]);
  expect(await stock()).toMatchObject({ MUG: 7 });
  const orders = (await call("GET", `/orders?marketplace=${body.id}`)).body.items;
  expect(Object.fromEntries(orders.map((o: any) => [o.reference, [o.status, o.trackingNumber, o.country]]))).toEqual({ 1: ["new", "", "AE"], "A-2": ["shipped", "T1", "AE"] });
  Object.assign(site.orders[0], { status: "cancelled", changed: "9" });
  site.orders.pop();
  expect((await sync()).problems).toEqual([]);
  expect(await stock()).toMatchObject({ MUG: 9 });
});

test("the instructions for a website's developer are what is really read", async () => {
  const { websiteGuide } = await import("../../web/lib/website-guide.ts");
  const answers = [...websiteGuide.matchAll(/^\{.*\}$|^\{[\s\S]*?^\}$/gm)].map(([json]) => JSON.parse(json));
  expect(answers).toHaveLength(3);
  const get = async (address: string, headers: Record<string, string>) =>
    headers.authorization
      ? { status: 200, headers: {}, text: JSON.stringify(answers[["store", "orders", "products"].indexOf(new URL(address).searchParams.get("list")!)]) }
      : { status: 401, headers: {}, text: "" };
  const example = createWebsite(get);
  expect(await example.check({ key: "x" }, "https://myshop.com/")).toEqual({ name: "My Shop", currency: "AED" });
  const store = await example.open({ key: "x" }, "https://myshop.com/");
  expect(await store.order("1001")).toMatchObject({ order: { status: "new", items: [{ sku: "SHIRT-S", quantity: 2, price: { amount: 49.5, currency: "AED" } }] } });
  expect(await store.products()).toMatchObject({ skipped: [], total: 1, products: [{ optionNames: ["Size", "Color"], variants: [{ stock: 12, cost: 20 }] }] });
});

test("a shop's address can't lead into our own network", async () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.1", "172.20.0.1", "169.254.169.254", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "nonsense"]) {
    expect(isPublic(ip), ip).toBe(false);
  }
  for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) expect(isPublic(ip), ip).toBe(true);
  for (const address of ["http://shop.com", "https://127.0.0.1/", "https://[::1]/", "https://shop.com:8443/", "https://2130706433/"]) {
    expect(() => publicGet(address, {}), address).toThrow("starts with https");
  }
  // Its name leads to this machine.
  await expect(publicGet("https://localhost/", {})).rejects.toThrow("public internet");
});
