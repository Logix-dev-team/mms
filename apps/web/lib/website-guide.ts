/** What the developer of somebody's own website has to make. `apps/api/src/website.ts` reads what it answers. */
export const websiteGuide = `# Connect your website to Stoklix

Stoklix reads orders and products from one address on your website, about every ten minutes. It never sends or changes anything. You make that address, protect it with a key, and answer in the form below.

## The address

- Any address works, such as https://myshop.com/api/stoklix or https://myshop.com/stoklix.php. It has to start with https and be reachable from the internet.
- Stoklix sends GET requests and says what it wants with "list": ?list=store, ?list=orders or ?list=products.
- Every request has the header "Authorization: Bearer YOUR_KEY". Make a long random key of at least 20 characters, and keep it out of your code.
- Answer 401 when the key is missing or wrong. These are your customers' details, so Stoklix won't connect to an address that answers without it.
- Answer with status 200 and JSON. Don't forward to another address.

## ?list=store

{ "name": "My Shop", "currency": "AED" }

## ?list=orders

Stoklix adds one of these:

- changed_since=2026-12-17T09:30:00Z: every order that was added or changed at or after this time (UTC), the oldest change first. A new status counts as a change.
- reference=1001,1002: only the orders with these numbers.

And page=1, page=2 and so on. Send up to 100 orders a page, and "more": true while there are further pages.

{
  "orders": [
    {
      "reference": "1001",
      "placed_at": "2026-12-17T09:30:00Z",
      "status": "new",
      "currency": "AED",
      "tracking_number": null,
      "customer": {
        "name": "Sara Ali",
        "phone": "+971500000000",
        "address": "12 Palm Street",
        "city": "Dubai",
        "country": "AE"
      },
      "items": [
        { "sku": "SHIRT-S", "name": "Shirt, small", "quantity": 2, "price": 49.50 }
      ]
    }
  ],
  "more": false
}

- reference: your order number. It never changes.
- placed_at: when it was placed, with its time zone. Z means UTC.
- status: one of
  - waiting: not to be sent yet, such as while waiting for a card payment. Stoklix leaves it out until it changes.
  - new: to be sent. Use this for cash on delivery too.
  - shipped, delivered
  - cancelled: cancelled, or refunded before it was sent.
- price: for one unit, after discounts and before tax. A number such as 49.50, not in fils or cents.
- sku: the same as in your products. Stoklix matches by it.
- country: two letters, such as AE.
- tracking_number, customer and everything in it can be null.

## ?list=products

With page=1, page=2 and so on. Send about 50 products a page, always in the same order, such as by their id.

{
  "products": [
    {
      "name": "Shirt",
      "description": "Soft cotton.",
      "brand": "Nova",
      "category": "Clothing",
      "status": "active",
      "images": ["https://myshop.com/shirt.jpg"],
      "variants": [
        {
          "sku": "SHIRT-S",
          "barcode": "6291000000000",
          "options": { "Size": "S", "Color": "Navy" },
          "price": 55.00,
          "cost": 20.00,
          "stock": 12
        }
      ]
    }
  ],
  "more": false,
  "total": 1
}

- variants: at least one. A product without sizes or colors has a single variant without options.
- options: up to 3 different ones for each product.
- sku: different for every variant, and never empty.
- price: what it sells for now. cost: what you pay for it, if you know.
- stock: what is left to sell. Orders that are new, shipped or delivered are already taken out. Orders that are waiting or cancelled are not. Use null if you don't count it.
- status: active, or draft when it isn't for sale.
- Only name, variants, sku and price are needed. The rest can be null or left out.

## Try it

curl -H "Authorization: Bearer YOUR_KEY" "https://myshop.com/api/stoklix?list=store"
curl -H "Authorization: Bearer YOUR_KEY" "https://myshop.com/api/stoklix?list=orders&changed_since=2026-12-01T00:00:00Z&page=1"
curl -H "Authorization: Bearer YOUR_KEY" "https://myshop.com/api/stoklix?list=products&page=1"
curl -i "https://myshop.com/api/stoklix?list=orders&page=1"

The last one has to answer 401. Then enter the address and the key in Stoklix, under Settings, Integrations. It checks all three lists and says what isn't right.
`;
