# Logix Contact: Marketplace Management System

Create marketplaces, add products with variants, and track the stock of each variant.

- `apps/web`: Next.js frontend, on http://localhost:3000
- `apps/api`: Fastify API, on http://localhost:4000, with Postgres through Drizzle

## Run it

You need Node 22 or newer, and Docker.

```bash
npm install
npm run db:up   # starts Postgres on port 5462
npm run dev     # starts the API and the website
```

The first time you open the website, it asks you to create your account. There is no default password, and for now there is only the one account.

The API applies database migrations each time it starts. Settings are optional; see the `.env.example` file in each app.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the API tests in a separate `logix_test` database |
| `npm run typecheck` | Checks types in both apps |
| `npm run db:generate -w @logix/api` | Writes a migration after you edit `apps/api/src/db/schema.ts` |
| `npm run reset-password -w @logix/api -- you@example.com` | Sets a new password when you have forgotten yours |
| `npm run db:down` | Stops Postgres and keeps the data |

## How it works

- A **marketplace** holds its own products. Its usual currency is what new prices start with. Its `channel` (Amazon, Noon, Shopify, Website or Other) picks the logo. To add one, extend `channels` in `apps/api/src/schemas.ts`, and the logos and names in `apps/web/components/channel.tsx`.
- A **product** has up to 3 options (such as Size and Color) and at least one **variant**. Options are set when the product is created.
- A **variant** has its own SKU, barcode, price, currency, cost, stock and low stock level. SKUs are unique within a marketplace, ignoring case.
- Amounts in different currencies are totalled separately, never converted.
- **Colors** belong to the product, so every size of a color looks the same. Each color can have its own image.
- **Images** are scaled down in the browser, then stored in `apps/api/uploads` (change it with `UPLOAD_DIR`). Include that folder in backups. Files stay there after you remove an image from a product.
- **Stock** only changes through `POST /variants/:id/stock`, which also records the reason. It can't go below zero, even when several sales arrive at once.
- A **sale** is a stock change with the reason "sold". It keeps the price at that moment, so revenue doesn't move when you change a price later. Revenue is before returns.
- **Sign-in** lasts 30 days. Changing the password signs out every other device. Ten wrong passwords for one email in 15 minutes lock it for a while.
- Money is stored in hundredths (`priceCents`: 1999 is 19.99).

## API

Every route needs the sign-in cookie, except `/health`, `/auth/status`, `/auth/setup`, `/auth/login` and `/auth/logout`.

| Method and path | Purpose |
| --- | --- |
| `GET /auth/status` | Who is signed in, and whether an account exists yet |
| `POST /auth/setup`, `/auth/login`, `/auth/logout` | Create the first account, sign in, sign out |
| `GET, PATCH /auth/me`, `POST /auth/password` | Read and edit your profile, change your password |
| `GET, POST /marketplaces` | List with totals, create |
| `GET, PATCH, DELETE /marketplaces/:id` | Read, edit, delete (only when it has no products) |
| `GET /products` | List; filter with `marketplace`, `q`, `status`, `color`, `size`, `stock=ok\|low\|out`, `page`, `pageSize` |
| `GET /products/filters` | Colors and sizes in use |
| `POST /marketplaces/:id/products` | Create a product with its variants and opening stock |
| `GET, PATCH, DELETE /products/:id` | Read, edit, delete |
| `GET /products/:id/performance?days=30` | One product's sales, units sold per variant, and daily stock changes |
| `GET /products/:id/movements`, `GET /movements` | Stock history of one product, or of everything |
| `GET /dashboard?days=30` | Daily stock changes, what to restock, latest changes |
| `GET /performance?days=30` | Sales per marketplace against the period before, and stock health |
| `POST /uploads`, `GET /uploads/:name` | Add an image (JPG, PNG or WebP, up to 10 MB), fetch it |
| `POST /products/:id/variants` | Add a variant |
| `PATCH, DELETE /variants/:id` | Edit, delete |
| `POST /variants/:id/stock` | Change stock: `{ "delta": -2, "reason": "sold", "note": "" }` |

Errors are returned as `{ "message": "..." }`.

## Before putting it online

Everything except the sign-in page needs an account. In development, both apps only accept connections from your own machine.

1. Create the first account before anyone else can reach the site, since whoever opens it first is asked to.
2. Serve it over HTTPS and set `COOKIE_SECURE=true` for the API.
3. Set `API_URL` for both `next build` and `next start`. It is read when the website is built.
4. Keep the API itself off the public internet. The website passes requests on to it.
