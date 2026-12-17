# Stoklix: Marketplace Management System

Create marketplaces, add products with variants, and track the stock of each variant.

- `apps/web`: Next.js frontend, on http://localhost:3000
- `apps/api`: Fastify API, on http://localhost:4000, with Postgres through Prisma

## Run it

You need Node 22.12 or newer, and Docker.

```bash
npm install
npm run db:up   # starts Postgres on port 5462
npm run dev     # starts the API and the website
```

The first time you open the website, it asks you to create your account and your workspace. There is no default password.

The API applies database migrations each time it starts. Settings are optional; see the `.env.example` file in each app.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the API tests in a separate `logix_test` database, made anew each time |
| `npm run typecheck` | Checks types in both apps |
| `npm run db:migrate -w @logix/api -- --name what_changed` | Writes a migration after you edit `apps/api/prisma/schema.prisma`, and applies it |
| `npm run reset-password -w @logix/api -- you@example.com` | Sets a new password when you have forgotten yours |
| `npm run db:down` | Stops Postgres and keeps the data |

**A database from before the move to Prisma** already has every table, so the first migration has to be marked as done. Without this the API stops with `P3005`. Start the last version with Drizzle once, so that it is up to date, then run this in `apps/api`:

```bash
npx prisma migrate resolve --applied 0_init
```

## Database code

- The tables are in `apps/api/prisma/schema.prisma`, with notes on what each column means. A few rules that Prisma can't describe, such as SKUs being unique whatever their case, are only in the migrations. The top of that file lists them: check that a new migration doesn't drop one.
- Reading and saving goes through the Prisma client. Reports and other sums are SQL, with `$queryRaw`. Values put into it with `${}` are sent separately, so they can't change the query. Never use `$queryRawUnsafe` or `Prisma.raw` with something a person typed.
- `npm install` writes the client to `apps/api/src/generated`, which isn't in git. After pulling a change to the tables, run it again.

## How it works

- A **workspace** is one business using the system. It has its own name, logo, marketplaces, orders, settings, members and roles, and sees nothing of the others. Its logo replaces ours at the top of the menu; the sign-in pages keep ours. A person can be in several, and switches in the menu under their picture.
- A **role** is a set of permissions in one workspace. A new workspace starts with Owner, Admin, Manager, Staff and Viewer. All but Owner can be changed, and more can be added. To add a permission, extend `apps/api/src/permissions.ts`, and describe it in `apps/web/lib/permissions.ts`.
- Nobody can give, change or take away a role that allows more than their own, or change their own role. This also means a workspace always keeps an owner.
- **Every route says who may use it**, in `config.access`. The API doesn't start if one doesn't. `apps/api/src/access.ts` checks that, and that the `:id` in an address belongs to the workspace. Lists, reports and ids inside a request aren't covered by it: limit those with `ofScope`, or `inScope` in SQL.
- Unit costs are taken out of every response for someone without `sales.view`. The website also hides what a role can't do, but the API is what enforces it.
- An **invite** is a link that works once, for one email address, for 7 days. No email is sent: you copy the link and pass it on.
- A **marketplace** holds its own products. Its usual currency is what new prices start with. Its `channel` (Amazon, Noon, Shopify, WordPress, Website, Warehouse or Other) picks the logo. A warehouse works the same way, but the website doesn't offer it for orders. To add one, extend `channels` in `apps/api/src/schemas.ts`, and the logos and names in `apps/web/components/channel.tsx`.
- A **product** has up to 3 options (such as Size and Color) and at least one **variant**. Options are set when the product is created.
- A **variant** has its own SKU, barcode, price, currency, cost, stock and low stock level. SKUs are unique within a marketplace, ignoring case.
- Amounts in different currencies are totalled separately, never converted.
- **Colors** belong to the product, so every size of a color looks the same. Each color can have its own image.
- **Images** are scaled down in the browser, then stored in `apps/api/uploads` (change it with `UPLOAD_DIR`). Include that folder in backups. Files stay there after you remove an image from a product.
- **Stock** only changes through `changeStock` in `apps/api/src/stock.ts`, which also records the reason. Orders, transfers and `POST /variants/:id/stock` all use it. It can't go below zero, even when several sales arrive at once.
- **Inventory & Stock** has a row per SKU. Marketplaces and warehouses that use the same SKU (ignoring case) share a row. A SKU is low when its total is at or below the highest low stock level any of them has.
- A **transfer** moves units between two places that share a SKU. They leave the first one straight away, and are in transit until marked as received or put back.
- An **order** belongs to one marketplace, in one currency. Placing it takes its items out of stock. Cancelling puts them back and removes the sale from revenue. A return covers the whole order, and you choose whether it goes back into stock. The database calls a pending order `new`.
- Orders are entered by hand, or come in from Amazon, a WooCommerce shop, a Shopify store or your own website once its marketplace is connected. From Noon only prices and stock do.
- A **sale** is a stock change with the reason "sold". It keeps the price at that moment, so revenue doesn't move when you change a price later. Revenue is before returns.
- **Gross profit** is the price minus the unit cost, and nothing else: no ad spend, marketplace fees or shipping. A sale keeps the cost the variant had at that moment. Sales without one are left out of profit and margin, and the page says how much revenue that is.
- A **campaign** belongs to one marketplace, in one currency. Its results are entered by hand, per day. Its budget applies from a chosen month until you set a new one, so past months keep theirs.
- **Sales & Revenue**, **PPC & Advertising** and **Reports & Growth** show one currency at a time. When there are several, a picker appears.
- **Reports & Growth** downloads its CSV files in the browser, from the rows `GET /reports/:name` returns. To add a report, write its query in `apps/api/src/routes/growth.ts`, add its name to `reportParams`, and list it in `apps/web/components/report-downloads.tsx`.
- **Settings** are what new marketplaces, orders and SKUs start with, and the ROAS that counts as good. Changing them leaves existing items alone.
- **Sign-in** lasts 30 days. Each browser remembers which workspace it was in. Changing the password signs out every other device. Ten wrong passwords for one email in 15 minutes lock it for a while.
- Money is stored in hundredths (`priceCents`: 1999 is 19.99).

## Connect Amazon

In the portal, open **Settings**, then **Integrations**. It asks for the store and three keys of your app in Seller Central, under Develop Apps: the client ID, the client secret, and the refresh token that **Authorize app** gives you. The app needs the role Inventory and Order Tracking.

- Each marketplace keeps its own keys, locked in the database. What locks them is `SECRET_KEY`, or else the file `apps/api/secret.key`, which the API makes the first time. Keep a copy of it: without it, the keys have to be entered again.
- **Test sandbox keys** is for while Amazon is still reviewing your production app. It puts Amazon's own example orders through the real import inside a transaction, then rolls it back.
- Every ten minutes it reads the orders that changed, through Orders API v2026-01-01. It changes nothing on Amazon.
- Orders placed before connecting are left out, because the stock counted here already reflects them. Unpaid ones come in once they are paid.
- An order's items are matched by SKU. One that doesn't fit, such as for an unknown SKU or too little stock, is listed under **Integrations** and tried again at each check.
- Orders only move forwards, to shipped, delivered or cancelled. Returns are still recorded by hand.
- Buyers' names, phones and addresses are not read. Amazon allows that only with extra roles and has rules for keeping them.

## Connect WordPress

The shop has to run WooCommerce on https, with **Permalinks** set to anything but Plain. In WooCommerce, go to **Settings**, **Advanced**, **REST API** and add a key with the permission **Read** for an administrator. Then enter the shop's address and both keys under **Settings**, **Integrations** in the portal.

- The rules are the same as for Amazon: every ten minutes, matched by SKU, nothing from before connecting, nothing changed in the shop.
- An order comes in once it is Processing, or Completed, which counts as delivered. Cancelled, Failed and Refunded cancel an order that hasn't been shipped. Other statuses wait.
- **Import products** adds the shop's products and variations with their current price, stock, pictures, category and brand, matched by SKU. Ones already here are left alone, or get the shop's price and stock if you tick that. See `apps/api/src/catalog.ts`.
- Imported stock is the shop's count plus the units of orders that are still to come in, since the shop has already taken those out and Stoklix is about to.
- A product whose stock the shop doesn't count starts at 0. Ones without a SKU or a price, or with more than 3 options, are listed and left out.
- The price is what was paid after discounts, before tax and shipping.
- Customers' names, phones and addresses are read too, as they are the shop's own customers. Email addresses aren't.
- The API only connects to public https addresses, so nobody can use this to reach the inside of its network. See `apps/api/src/public-get.ts`.

## Connect Shopify

Since January 2026 a store can't make keys in its own settings any more. In the [Dev Dashboard](https://dev.shopify.com/dashboard/), with the account that owns the store:

1. Create an app, release a version with the scopes `read_orders,read_products,read_inventory`, and install it on the store.
2. Under **Settings**, **Access requests**, ask for protected customer data with name, address and phone. Shopify grants this right away. Without the details, orders come in without a customer.
3. Enter the store's `.myshopify.com` address and the app's client ID and secret under **Settings**, **Integrations** in the portal.

The rules are the same as for WooCommerce, including **Import products**. What differs:

- An order comes in as soon as it is placed, also when it is still to be paid, since that is how Shopify shows cash on delivery. Shopify takes it out of its own stock at that moment too.
- A fulfilled order counts as shipped, and as delivered once the carrier says so. Cancelling one, or refunding all of it before it is sent, cancels it here. Other edits and partial refunds after it came in aren't copied.
- Unit costs come in with new products. Gift cards and bundles are left out, as are products with more than 200 variants.
- The client ID and secret are exchanged for a pass that lasts a day and is only kept in memory.
- The API version is `VERSION` in `apps/api/src/shopify.ts`. Shopify supports each for at least a year.

## Connect Noon

In [Noon's Access page](https://access.noon.partners/en/), under **API Users**, add a service account with a role that can see your offers. Noon allows one per seller, with up to five keys. Choose the store and the `.json` key file it downloads under **Settings**, **Integrations** in the portal.

- It reads names, brands, prices and stock through Noon's Offer API, which can't change anything.
- Noon's API has no list of a seller's products. So **Import products** asks for SKUs, and can also update the ones already here. Pictures, variations and barcodes don't come in.
- Nothing is read by itself. Prices and stock are what Noon had at the last import.
- An offer that is switched off and shows no stock leaves the stock here alone, as Noon doesn't say whether that means none.
- Orders are still added by hand. Noon's API only gives those of an integration warehouse (FBPI), and cancels ones that aren't confirmed back to it, so reading alone isn't enough.
- **A key file is only for the seller's own use.** Noon wants a service that works for other sellers to use its OAuth sign-in, which takes a client that Noon approves. It ends in the same kind of key, so `apps/api/src/noon.ts` stays as it is. Do this before other sellers connect.

## Connect your own website

A website that wasn't made with WordPress or Shopify needs one address that answers in our form, protected by a key. Its developer finds the instructions in `apps/web/lib/website-guide.ts`, and the portal has a button to copy them. Then enter the address and the key under **Settings**, **Integrations**.

- The rules are the same as for WooCommerce, including **Import products**.
- Connecting tries all three lists and says what isn't right and where. It refuses an address that also answers without the key.
- `apps/api/src/website.ts` reads the answers, and a test reads the examples in the instructions with it. Only ever add to the form, as websites out there rely on it.

## Connect another kind of store

To add one, write a `Source` (see `apps/api/src/sync.ts`) and list it in `server.ts`, `routes/connections.ts` and `apps/web/components/connections.tsx`.

## API

Every route needs the sign-in cookie, except `/health`, `/auth/status`, `/auth/signup`, `/auth/login`, `/auth/logout`, `/invites/open` and `/invites/accept`. A role that doesn't allow something gets a 403, and anything in another workspace a 404.

| Method and path | Purpose |
| --- | --- |
| `GET /auth/status` | Who is signed in, and whether people can sign up |
| `POST /auth/signup`, `/auth/login`, `/auth/logout` | Create an account with a workspace, sign in, sign out |
| `GET, PATCH /auth/me`, `POST /auth/password` | Read and edit your profile, change your password |
| `GET, DELETE /auth/sessions` | How many other browsers you are signed in on, sign out of them |
| `GET /me` | Who is signed in, their workspaces, and their role and permissions in this one |
| `PATCH /workspace` | Change `name`, `logo`, `currency`, `country`, `lowStockAt` or `targetRoas` (300 is 3x) |
| `POST /workspaces`, `POST /workspace/switch` | Open another workspace, go to another one |
| `GET /members`, `PATCH, DELETE /members/:userId` | List members, change a role, remove someone |
| `GET, POST /roles`, `PATCH, DELETE /roles/:id` | List roles, add, edit, delete |
| `GET, POST /invites`, `DELETE /invites/:id` | List open invites, invite someone, withdraw |
| `POST /invites/open`, `POST /invites/accept` | See what an invite is for, join with it |
| `GET, POST /marketplaces` | List with totals, create |
| `GET, PATCH, DELETE /marketplaces/:id` | Read, edit, delete (only when it has no products, orders or campaigns) |
| `POST /integrations/amazon/sandbox` | Try sandbox keys with Amazon's example orders, keeping nothing |
| `POST /integrations` | Connect a store (`channel` is `amazon`, `wordpress`, `shopify`, `noon` or `website`) and add a marketplace for it |
| `GET, PUT, DELETE /marketplaces/:id/connection` | See, set or remove the link to its store |
| `POST /marketplaces/:id/connection/products` | Add one page of the store's products (`update`, `after` with the `next` of the page before, and `skus` for Noon) |
| `POST /marketplaces/:id/connection/sync` | Check the store for orders now |
| `GET /products` | List; filter with `marketplace`, `q`, `status`, `color`, `size`, `stock=ok\|low\|out`, `page`, `pageSize` |
| `GET /products/filters` | Colors and sizes in use |
| `POST /marketplaces/:id/products` | Create a product with its variants and opening stock |
| `GET, PATCH, DELETE /products/:id` | Read, edit, delete |
| `GET /products/:id/performance?days=30` | One product's sales, units sold per variant, and daily stock changes |
| `GET /products/:id/movements`, `GET /movements` | Stock history of one product, or of everything |
| `GET /dashboard?days=30` | Daily stock changes, what to restock, latest changes |
| `GET /performance?days=30` | Sales per marketplace against the period before, and stock health |
| `GET /sales?days=30` | Revenue, units, orders and profit per marketplace against the period before, and revenue per day; filter with `marketplaces=id,id`, `currency` |
| `GET /advertising?days=30` | Results per campaign against the period before, and six months of budget and spend; same filters |
| `GET /growth?days=30` | Totals against the period before, the products that moved most, and revenue for twelve months; same filters |
| `GET /reports/:name?days=30` | Rows of the `sales`, `orders`, `inventory` or `advertising` report; filter with `marketplaces=id,id` |
| `POST /marketplaces/:id/campaigns` | Add a campaign: `{ "name": "", "currency": "AED", "budget": { "month": "2026-12", "cents": 500000 } }` |
| `PATCH, DELETE /campaigns/:id` | Edit its name, status or budget, delete it with its results |
| `GET, PUT /campaigns/:id/days/:date` | Read or enter one day's `spendCents`, `salesCents`, `clicks` and `conversions` |
| `GET /orders` | List; filter with `marketplace`, `status`, `q`, `page`, `pageSize` |
| `GET /orders/summary?days=30` | Orders by status against the period before, and per day |
| `POST /marketplaces/:id/orders` | Place an order: `{ "items": [{ "variantId": "", "quantity": 1 }], "reference": "" }` |
| `GET, PATCH /orders/:id` | Read, edit its details |
| `POST /orders/:id/status` | Ship, deliver, cancel or return: `{ "status": "returned", "restock": true }` |
| `GET /inventory` | Stock per SKU over all marketplaces; filter with `q`, `stock=ok\|low\|out`, `page`, `pageSize` |
| `GET /inventory/summary?days=30` | Units in each place and in transit, now and when the period began |
| `POST /transfers`, `POST /transfers/:id/status` | Move stock; mark it `received` or `cancelled` |
| `POST /uploads`, `GET /uploads/:name` | Add an image (JPG, PNG or WebP, up to 10 MB), fetch it |
| `POST /products/:id/variants` | Add a variant |
| `PATCH, DELETE /variants/:id` | Edit, delete |
| `POST /variants/:id/stock` | Change stock: `{ "delta": -2, "reason": "sold", "note": "" }` |

Errors are returned as `{ "message": "..." }`.

## Before putting it online

Everything except the sign-in, sign-up and invite pages needs an account. In development, both apps only accept connections from your own machine.

1. Decide who may sign up. Anyone can by default, and gets a workspace of their own. Email addresses aren't checked and sign-ups aren't limited, so add both before opening it to the public, or set `ALLOW_SIGNUP=false` for the API. Create the first account yourself either way.
2. Serve it over HTTPS and set `COOKIE_SECURE=true` for the API.
3. Set `API_URL` for both `next build` and `next start`. It is read when the website is built.
4. Keep the API itself off the public internet. The website passes requests on to it.
