import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { buildApp } from "../src/app.ts";
import { createDb, runMigrations } from "../src/db/index.ts";

// Always a separate database: these tests empty every table.
const server = process.env.TEST_DATABASE_SERVER ?? "postgres://logix:logix@127.0.0.1:5462";
const db = createDb(`${server}/logix_test`);
const uploads = await mkdtemp(join(tmpdir(), "logix-uploads-"));
const app = buildApp(db, uploads);

const owner = { name: "Test Owner", email: "owner@example.com", password: "test-password-1" };
let cookie: string;
const sessionCookie = (res: { headers: Record<string, unknown> }) => String(res.headers["set-cookie"]).split(";")[0]!;

beforeAll(async () => {
  const admin = new pg.Client(`${server}/postgres`);
  await admin.connect();
  const { rowCount } = await admin.query("select 1 from pg_database where datname = 'logix_test'");
  if (!rowCount) await admin.query("create database logix_test");
  await admin.end();
  await runMigrations(db);
  await db.execute("truncate users cascade");
  const res = await app.inject({ method: "POST", url: "/auth/setup", payload: owner });
  cookie = sessionCookie(res);
});
beforeEach(() => db.execute("truncate marketplaces cascade"));
afterAll(async () => {
  await app.close();
  await db.$client.end();
  await rm(uploads, { recursive: true });
});

async function call(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object, as = cookie) {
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
  expect((await call("GET", "/auth/status", undefined, "")).body).toEqual({ user: null, needsSetup: false });
  expect((await call("POST", "/auth/setup", owner, "")).status).toBe(409);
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
  await db.execute(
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
  await db.execute("update stock_movements set created_at = now() - interval '10 days' where reason = 'sold'");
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
