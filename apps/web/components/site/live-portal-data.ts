import type { Channel, OrderStatus } from "@/lib/types";

/**
 * The sample shop the website shows, Nova Home, with the figures its real portal pages show (the screenshots in
 * public/product). A few SKUs past the first seven are added so the table fills, and they add up the same way.
 */

export type Place = "amazon" | "noon" | "website" | "warehouse";
export type StockRow = {
  name: string;
  sku: string;
  color?: { name: string; hex: string };
  amazon: number;
  noon: number;
  website: number;
  warehouse: number;
};

/** The sample shop warns at 15 or fewer. */
export const LOW = 15;

export const stockRows: StockRow[] = [
  { name: "Bamboo Cutting Board", sku: "BRD-BMB", amazon: 12, noon: 98, website: 98, warehouse: 420 },
  { name: "Cast Iron Skillet 26 cm", sku: "SKL-26", amazon: 77, noon: 55, website: 55, warehouse: 353 },
  { name: "Ceramic Mug, Set of 4", sku: "MUG-CR4-WHI", color: { name: "White", hex: "#ffffff" }, amazon: 33, noon: 33, website: 120, warehouse: 469 },
  { name: "Ceramic Mug, Set of 4", sku: "MUG-CR4-TER", color: { name: "Terracotta", hex: "#b85c38" }, amazon: 64, noon: 64, website: 72, warehouse: 572 },
  { name: "Chef Knife 20 cm", sku: "KNF-20", amazon: 60, noon: 12, website: 12, warehouse: 554 },
  { name: "Cotton Bath Towel", sku: "TWL-BTH-WHI", color: { name: "White", hex: "#ffffff" }, amazon: 28, noon: 28, website: 86, warehouse: 256 },
  { name: "Cotton Bath Towel", sku: "TWL-BTH-SAN", color: { name: "Sand", hex: "#d8c3a0" }, amazon: 120, noon: 120, website: 41, warehouse: 371 },
  { name: "Glass Storage, Set of 5", sku: "GLS-ST5", amazon: 26, noon: 21, website: 30, warehouse: 260 },
  { name: "Insulated Bottle 500 ml", sku: "BTL-INS-500", amazon: 40, noon: 35, website: 0, warehouse: 463 },
  { name: "LED Desk Lamp", sku: "LMP-LED", amazon: 9, noon: 9, website: 24, warehouse: 180 },
  { name: "Linen Duvet Cover, Queen", sku: "DUV-LIN-Q", amazon: 44, noon: 31, website: 18, warehouse: 205 },
];

export const rowKey = (r: StockRow) => r.sku;
export const rowTotal = (r: StockRow) => r.amazon + r.noon + r.website + r.warehouse;
export const isLow = (r: StockRow) => [r.amazon, r.noon, r.website].some((n) => n <= LOW);
/** The portal counts 8 SKUs to restock; the ones not in the table above make up the rest. */
export const restockElsewhere = 8 - stockRows.filter(isLow).length;

/** The headline numbers of the stock page, before any order on the website comes in. */
export const stockTotals = { total: 9480, amazon: 989, noon: 839, website: 989, warehouse: 6519, transit: 144 };
export const stockChange = { total: -10.5, amazon: -33.0, noon: -29.1, website: -21.9, warehouse: -2.2 };

export type Order = {
  id: string;
  date: string;
  channel: Channel;
  region: { code: string; place: string };
  items: string;
  more?: number;
  value: number;
  status: OrderStatus;
};

export const recentOrders: Order[] = [
  { id: "NAE69019655", date: "17 Dec 2026", channel: "noon", region: { code: "AE", place: "UAE – Dubai" }, items: "Glass Storage, Set of 5 × 2", more: 1, value: 435, status: "new" },
  { id: "407-3318842-1176305", date: "17 Dec 2026", channel: "amazon", region: { code: "AE", place: "UAE – Abu Dhabi" }, items: "Cast Iron Skillet 26 cm × 1", value: 249, status: "shipped" },
  { id: "#1041", date: "16 Dec 2026", channel: "website", region: { code: "AE", place: "UAE – Sharjah" }, items: "Cotton Bath Towel × 4", value: 300, status: "delivered" },
  { id: "NAE69019588", date: "16 Dec 2026", channel: "noon", region: { code: "SA", place: "KSA – Riyadh" }, items: "Ceramic Mug, Set of 4 × 1", value: 129, status: "delivered" },
  { id: "407-9912054-5530218", date: "16 Dec 2026", channel: "amazon", region: { code: "AE", place: "UAE – Dubai" }, items: "Linen Duvet Cover, Queen × 1", value: 289, status: "delivered" },
];

/** The orders page's figures for the last 30 days. They add up to 788. */
export const orderCounts: Record<OrderStatus, number> = { new: 34, shipped: 42, delivered: 665, cancelled: 24, returned: 23 };
/** Orders a day, 18 Nov to 17 Dec, as the chart on the orders page shows them. */
export const dailyOrders = [25, 30, 27, 27, 22, 28, 33, 29, 43, 39, 37, 32, 22, 14, 17, 22, 29, 25, 25, 28, 19, 27, 26, 30, 26, 26, 30, 16, 23, 24];
export const dayLabels = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10, 18 + i));
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
});

/** Revenue a day in AED, this period and the one before, as on the sales page. */
export const dailyRevenue = [
  3100, 4300, 3500, 5200, 3900, 6100, 4200, 3600, 5700, 6600, 5100, 3700, 2600, 2900, 2500, 2700, 4000, 3400, 4100, 3100,
  3000, 3600, 6400, 2900, 4800, 3700, 3900, 4300, 4100, 4139,
];
export const previousRevenue = [
  2600, 2900, 2400, 3500, 3600, 3200, 3700, 2800, 3500, 4200, 3300, 3700, 2900, 4800, 3400, 2500, 3500, 2700, 4100, 4600,
  3800, 3500, 3300, 2900, 3700, 4500, 4400, 3700, 3300, 2800,
];
export const salesTotals = { revenue: 125144, units: 1110, profit: 68740, margin: 54.9 };
export const byChannel: { channel: Channel; name: string; revenue: number; color: string }[] = [
  { channel: "amazon", name: "Amazon", revenue: 58936, color: "#3f5fd6" },
  { channel: "noon", name: "Noon", revenue: 33270, color: "#e0a400" },
  { channel: "website", name: "Website", revenue: 32938, color: "#a045d6" },
];

/** Revenue by month in 2026, in thousands of AED. December isn't over. */
export const months = [
  ["Jan", 38.2], ["Feb", 39.9], ["Mar", 50.1], ["Apr", 51.7], ["May", 60.8], ["Jun", 69.8],
  ["Jul", 78.4], ["Aug", 82.4], ["Sept", 83.4], ["Oct", 105.9], ["Nov", 119.2], ["Dec", 63.9],
] as const;

export const growth = [
  { label: "Revenue growth", value: 22.1, note: "AED 102,464 to AED 125,144" },
  { label: "Order growth", value: 20.9, note: "632 to 764" },
  { label: "Unit growth", value: 20.9, note: "918 to 1,110" },
  { label: "Average order growth", value: 1.0, note: "AED 162 to AED 164" },
];

export const downloads = [
  { name: "Sales", text: "Each sale, with its revenue and profit" },
  { name: "Orders", text: "Each order, with its customer and total" },
  { name: "Advertising", text: "Each campaign's results, day by day" },
  { name: "Inventory", text: "Every SKU's stock and value, as of now" },
];

/** The orders that come in while someone watches, one after another. */
export const incoming: { sku: string; place: Exclude<Place, "warehouse">; qty: number; price: number; code: string; city: string }[] = [
  { sku: "KNF-20", place: "noon", qty: 1, price: 195, code: "AE", city: "Dubai" },
  { sku: "SKL-26", place: "amazon", qty: 1, price: 249, code: "AE", city: "Abu Dhabi" },
  { sku: "MUG-CR4-TER", place: "website", qty: 2, price: 129, code: "AE", city: "Sharjah" },
  { sku: "BRD-BMB", place: "amazon", qty: 1, price: 89, code: "SA", city: "Riyadh" },
  { sku: "TWL-BTH-SAN", place: "noon", qty: 3, price: 75, code: "AE", city: "Dubai" },
  { sku: "LMP-LED", place: "website", qty: 1, price: 159, code: "AE", city: "Dubai" },
  { sku: "KNF-20", place: "amazon", qty: 1, price: 195, code: "AE", city: "Al Ain" },
  { sku: "BTL-INS-500", place: "noon", qty: 2, price: 69, code: "AE", city: "Ajman" },
];

/** Selling price and unit cost of each SKU, in AED. */
export const prices: Record<string, { price: number; cost: number }> = {
  "BRD-BMB": { price: 89, cost: 32 },
  "SKL-26": { price: 249, cost: 110 },
  "MUG-CR4-WHI": { price: 129, cost: 48 },
  "MUG-CR4-TER": { price: 129, cost: 48 },
  "KNF-20": { price: 195, cost: 78 },
  "TWL-BTH-WHI": { price: 75, cost: 26 },
  "TWL-BTH-SAN": { price: 75, cost: 26 },
  "GLS-ST5": { price: 149, cost: 60 },
  "BTL-INS-500": { price: 69, cost: 22 },
  "LMP-LED": { price: 159, cost: 70 },
  "DUV-LIN-Q": { price: 289, cost: 120 },
};

/** Each place the sample shop sells or keeps stock, over the last 30 days. Sales add up to 764 and units to 1,110. */
export const markets: { place: Place; name: string; revenue: number; sales: number; units: number; skus: number; elsewhere: number }[] = [
  { place: "amazon", name: "Amazon", revenue: 58936, sales: 360, units: 520, skus: 17, elsewhere: 1 },
  { place: "noon", name: "Noon", revenue: 33270, sales: 214, units: 312, skus: 17, elsewhere: 2 },
  { place: "website", name: "Website", revenue: 32938, sales: 190, units: 278, skus: 17, elsewhere: 1 },
  { place: "warehouse", name: "Main warehouse", revenue: 0, sales: 0, units: 0, skus: 17, elsewhere: 0 },
];
