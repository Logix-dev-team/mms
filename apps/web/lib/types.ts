export const currencies = ["USD", "EUR", "GBP", "INR", "AED", "AUD", "CAD", "SGD", "SAR", "EGP"] as const;
export type Currency = (typeof currencies)[number];

export type Money = { currency: Currency; cents: number };

export type Status = "draft" | "active" | "archived";
export type Reason = "initial" | "received" | "sold" | "returned" | "damaged" | "correction" | "cancelled" | "transferred";

export type Channel = "amazon" | "noon" | "shopify" | "wordpress" | "website" | "warehouse" | "other";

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

/** How a connected marketplace gets its orders. */
export type Connection = {
  connection: { store: string; importFrom: string; checkedAt: string | null; error: string } | null;
  /** Orders that couldn't be added, and why. */
  problems: { reference: string; message: string }[];
};

/** One page of a store's products brought in. The first three count SKUs. */
export type ImportedPage = {
  added: number;
  updated: number;
  kept: number;
  /** SKUs whose stock the store doesn't count. */
  uncounted: string[];
  skipped: { name: string; message: string }[];
  /** Products this page was about, and what to ask for the next one. */
  read: number;
  next?: string;
  total?: number;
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

/** One SKU with everywhere it is kept. */
export type InventoryItem = {
  key: string;
  units: number;
  level: "ok" | "low" | "out";
  listings: { variant: Variant; product: ProductSummary }[];
};

export type Transfer = { id: string; sku: string; fromName: string; toName: string; quantity: number; createdAt: string };

/** `before` is the units when the period began. */
export type InventorySummary = {
  places: (Pick<Marketplace, "id" | "name" | "channel"> & { units: number; before: number })[];
  inTransit: { units: number; before: number; transfers: Transfer[] };
  /** How many SKUs have each stock level. */
  skus: Record<"ok" | "low" | "out", number>;
};

export type OrderStatus = "new" | "shipped" | "delivered" | "cancelled" | "returned";

export type OrderItem = {
  id: string;
  /** Null once the variant has been deleted. */
  variantId: string | null;
  productName: string;
  sku: string;
  variantName: string;
  quantity: number;
  priceCents: number;
};

export type Order = {
  id: string;
  number: number;
  /** The marketplace's own order number, or empty. */
  reference: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  /** Two-letter code, or empty. */
  country: string;
  city: string;
  address: string;
  trackingNumber: string;
  note: string;
  currency: Currency;
  createdAt: string;
  marketplace: Pick<Marketplace, "id" | "name" | "channel">;
  items: OrderItem[];
};

export type OrderDetails = Omit<Order, "items"> & {
  items: (OrderItem & { product: ProductSummary | null; variant: Variant | null })[];
};

export type OrderSummary = {
  current: Record<OrderStatus, number>;
  previous: Record<OrderStatus, number>;
  daily: { date: string; orders: number }[];
};

/** Money in cents, in the report's currency. */
export type SalesFigures = {
  revenue: number;
  units: number;
  orders: number;
  /** Over the sales whose unit cost was known, which brought in `costedRevenue`. */
  profit: number;
  costedRevenue: number;
};

export type SalesReport = {
  currency: Currency;
  /** Every currency sold in, most used first. */
  currencies: Currency[];
  marketplaces: (Pick<Marketplace, "id" | "name" | "channel"> & { current: SalesFigures; previous: SalesFigures })[];
  daily: { date: string; current: number; previous: number }[];
};

export type Mover = {
  id: string;
  name: string;
  image: string | null;
  marketplace: Pick<Marketplace, "id" | "name" | "channel">;
  /** Revenue in this period and the one before. */
  current: number;
  previous: number;
};

export type GrowthReport = {
  currency: Currency;
  /** Every currency sold in, most used first. */
  currencies: Currency[];
  current: Pick<SalesFigures, "revenue" | "units" | "orders">;
  previous: Pick<SalesFigures, "revenue" | "units" | "orders">;
  /** The last twelve, ending with this one, which isn't over yet. */
  months: { month: string; revenue: number; units: number }[];
  growing: Mover[];
  slowing: Mover[];
};

export type AdResults = { spend: number; sales: number; clicks: number; conversions: number };

export type Campaign = {
  id: string;
  name: string;
  status: "active" | "paused";
  marketplace: Pick<Marketplace, "id" | "name" | "channel">;
  /** This month's. */
  budget: number;
  monthSpend: number;
  current: AdResults;
  previous: AdResults;
};

export type AdReport = {
  /** Null when there are no campaigns. */
  currency: Currency | null;
  currencies: Currency[];
  months: { month: string; budget: number; spend: number }[];
  campaigns: Campaign[];
};

export type DailyStock = { date: string; added: number; removed: number };

export type Dashboard = { daily: DailyStock[]; restock: RestockItem[]; recent: ActivityItem[] };

export type Permission =
  | "products.view"
  | "products.manage"
  | "stock.manage"
  | "marketplaces.manage"
  | "orders.view"
  | "orders.manage"
  | "ads.view"
  | "ads.manage"
  | "sales.view"
  | "reports.download"
  | "settings.manage"
  | "members.manage";

export type Workspace = {
  id: string;
  name: string;
  /** Upload path. Shown in place of our own logo. */
  logo: string | null;
  /** What a new marketplace starts with. */
  currency: Currency;
  /** Two-letter code a new order starts with. Empty for none. */
  country: string;
  /** What a new SKU starts with. */
  lowStockAt: number;
  /** In hundredths: 300 is 3x. */
  targetRoas: number;
};

export type Me = {
  user: User;
  /** Null for someone who isn't in a workspace. */
  workspace: Workspace | null;
  role: { id: string; name: string; isOwner: boolean } | null;
  permissions: Permission[];
  workspaces: Pick<Workspace, "id" | "name" | "logo">[];
  canAddWorkspace: boolean;
};
export type SignedIn = Me & { workspace: Workspace; role: NonNullable<Me["role"]> };

export type Member = User & { joinedAt: string; role: { id: string; name: string; isOwner: boolean } };
export type Role = {
  id: string;
  name: string;
  isOwner: boolean;
  permissions: Permission[];
  memberCount: number;
  /** Whether the signed-in user may change it, or give it to someone. */
  mayGive: boolean;
};
export type Invite = { id: string; email: string; expiresAt: string; role: { id: string; name: string } };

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

/** What the sign-in page needs. `isFirst` is true while there are no accounts at all. */
export type AuthStatus = { user: User | null; isFirst: boolean; canSignUp: boolean };
