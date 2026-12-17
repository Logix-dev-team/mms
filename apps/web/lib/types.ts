export const currencies = ["USD", "EUR", "GBP", "INR", "AED", "AUD", "CAD", "SGD"] as const;
export type Currency = (typeof currencies)[number];

export type Money = { currency: Currency; cents: number };

export type Status = "draft" | "active" | "archived";
export type Reason = "initial" | "received" | "sold" | "returned" | "damaged" | "correction";

export type Channel = "amazon" | "noon" | "shopify" | "website" | "other";

export type Marketplace = {
  id: string;
  name: string;
  channel: Channel;
  description: string;
  /** What new prices start with. */
  currency: Currency;
  productCount: number;
  variantCount: number;
  units: number;
  values: Money[];
  lowCount: number;
  outCount: number;
};

export type Variant = {
  id: string;
  sku: string;
  barcode: string;
  options: Record<string, string>;
  priceCents: number;
  currency: Currency;
  costCents: number | null;
  stock: number;
  lowStockAt: number;
};

export type ProductColor = { name: string; hex: string; image: string | null };

export type Product = {
  id: string;
  marketplaceId: string;
  name: string;
  description: string;
  brand: string;
  category: string;
  images: string[];
  colorOption: string | null;
  colors: ProductColor[];
  status: Status;
  optionNames: string[];
  createdAt: string;
  updatedAt: string;
  variants: Variant[];
};

/** A product without its variants, as it appears beside a single one. */
export type ProductSummary = Omit<Product, "variants">;

export type Page<T> = { total: number; page: number; pageSize: number; items: T[] };
export type ListedProduct = Omit<Product, "variants"> & {
  marketplace: Pick<Marketplace, "id" | "name" | "channel" | "currency">;
  /** `matches` is false for variants the color, size or stock filter leaves out. */
  variants: (Variant & { matches: boolean })[];
};

export type Movement = {
  id: string;
  variantId: string;
  sku: string;
  delta: number;
  stockAfter: number;
  reason: Reason;
  note: string;
  createdAt: string;
};

export type ActivityItem = Omit<Movement, "variantId" | "sku"> & RestockItem;

export type RestockItem = {
  variant: Variant;
  product: ProductSummary;
  marketplace: Pick<Marketplace, "id" | "name">;
};

export type DailyStock = { date: string; added: number; removed: number };

export type Dashboard = { daily: DailyStock[]; restock: RestockItem[]; recent: ActivityItem[] };

export type User = { id: string; name: string; email: string; avatar: string | null };

export type Sales = { units: number; sales: number; revenue: Money[] };
export type ProductPerformance = {
  daily: DailyStock[];
  current: Sales;
  previous: Sales;
  /** Units sold in the period, by variant id. */
  sold: Record<string, number>;
};
export type Performance = {
  marketplaces: { id: string; current: Sales; previous: Sales }[];
  health: { product: ProductSummary; marketplace: string; total: number; inStock: number; low: number; out: number }[];
};
