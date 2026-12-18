"use client";

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  ChartColumn,
  ChevronDown,
  Download,
  History,
  House,
  Layers,
  Megaphone,
  Package,
  PanelLeft,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
  Check,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChannelLogo } from "@/components/channel";
import { Logo } from "@/components/logo";
import { OrderFunnel } from "@/components/order-funnel";
import { OrderStatusTag } from "@/components/order-status";
import { StatCard, StatGrid } from "@/components/stat-card";
import { StockLevelTag } from "@/components/stock";
import { stockLevel } from "@/lib/format";
import { flag } from "@/lib/regions";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  LOW,
  type Order,
  type Place,
  byChannel,
  dailyOrders,
  dailyRevenue,
  dayLabels,
  downloads,
  growth,
  incoming,
  isLow,
  months,
  orderCounts,
  previousRevenue,
  recentOrders,
  restockElsewhere,
  rowTotal,
  salesTotals,
  stockChange,
  stockRows,
  stockTotals,
  markets,
  prices,
} from "./live-portal-data";

export type Page = "stock" | "orders" | "markets" | "products" | "sales" | "reports";
export const pageTitles: Record<Page, string> = {
  stock: "Inventory & Stock",
  markets: "Marketplaces",
  products: "Products & SKUs",
  orders: "Orders",
  sales: "Sales & Revenue",
  reports: "Reports & Growth",
};

const ease = [0.16, 1, 0.3, 1] as const;
const n = (v: number) => v.toLocaleString("en-US");
const aed = (v: number, cents = false) =>
  `AED ${v.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
const placeName: Record<Place, string> = { amazon: "Amazon", noon: "Noon", website: "Website", warehouse: "Main warehouse" };
/** How often an order comes in while the portal is on screen. */
const ORDER_MS = 5200;

type Toast = { key: number; channel?: Channel; title: string; text: string };

/**
 * The portal, built from its own parts and filled with the sample shop, working: the pages switch, search and
 * filters work, the charts answer the pointer, and orders keep coming in while it is on screen.
 */
export function LivePortal({
  page,
  onPage,
  running,
  onTouch,
  auto = false,
}: {
  page: Page;
  onPage: (page: Page) => void;
  /** Whether orders should come in: only while the portal is on screen. */
  running: boolean;
  /** Called the first time the visitor does something in it. */
  onTouch: () => void;
  /** Whether the tour is playing by itself, so the pages can show what they do. */
  auto?: boolean;
}) {
  const still = useReducedMotion();
  const [rows, setRows] = useState(stockRows);
  const [orders, setOrders] = useState(recentOrders);
  const [totals, setTotals] = useState(stockTotals);
  const [arrived, setArrived] = useState({ orders: 0, revenue: 0, units: 0 });
  const [flash, setFlash] = useState<{ sku: string; place: Place; key: number } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const [byPlace, setByPlace] = useState<Record<Place, { sales: number; units: number; revenue: number }>>({
    amazon: { sales: 0, units: 0, revenue: 0 },
    noon: { sales: 0, units: 0, revenue: 0 },
    website: { sales: 0, units: 0, revenue: 0 },
    warehouse: { sales: 0, units: 0, revenue: 0 },
  });
  // Each store is checked for new orders on its own; this is the one being checked now, and when each was last.
  const [checking, setChecking] = useState<Place | null>(null);
  const [checkedAt, setCheckedAt] = useState<Record<Place, number>>({ amazon: -2, noon: -4, website: -1, warehouse: 0 });
  const step = useRef(0);
  const main = useRef<HTMLElement>(null);

  const say = useCallback((t: Omit<Toast, "key">) => setToast({ ...t, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const gone = window.setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(gone);
  }, [toast]);

  // A new order, from one of the stores: the stock goes down where it sold, and the order joins the list.
  useEffect(() => {
    if (!running || still) return;
    let later = 0;
    const tick = window.setInterval(() => {
      if (document.hidden) return;
      const i = step.current++;
      const o = incoming[i % incoming.length];
      setChecking(o.place);
      later = window.setTimeout(() => arrive(i, o), 1300);
    }, ORDER_MS);
    function arrive(i: number, o: (typeof incoming)[number]) {
      setChecking(null);
      setCheckedAt((c) => ({ ...c, [o.place]: i + 1 }));
      const row = stockRows.find((r) => r.sku === o.sku)!;
      const id =
        o.place === "noon"
          ? `NAE${69019656 + i}`
          : o.place === "amazon"
            ? `407-${1000000 + ((4410023 + i * 7919) % 9000000)}-${1000000 + ((1176305 + i * 104729) % 9000000)}`
            : `#${1042 + i}`;
      const order: Order = {
        id,
        date: "Just now",
        channel: o.place,
        region: { code: o.code, place: `${o.code === "SA" ? "KSA" : "UAE"} – ${o.city}` },
        items: `${row.name} × ${o.qty}`,
        value: o.price * o.qty,
        status: "new",
      };
      setRows((rs) => rs.map((r) => (r.sku === o.sku ? { ...r, [o.place]: Math.max(0, r[o.place] - o.qty) } : r)));
      setTotals((t) => ({ ...t, total: t.total - o.qty, [o.place]: t[o.place] - o.qty }));
      setOrders((os) => [order, ...os].slice(0, 6));
      setArrived((a) => ({ orders: a.orders + 1, revenue: a.revenue + order.value, units: a.units + o.qty }));
      setByPlace((b) => ({
        ...b,
        [o.place]: { sales: b[o.place].sales + 1, units: b[o.place].units + o.qty, revenue: b[o.place].revenue + order.value },
      }));
      setFlash({ sku: o.sku, place: o.place, key: i });
      setFresh(id);
      say({
        channel: o.place,
        title: `New order on ${placeName[o.place]}`,
        text: `${row.name} × ${o.qty} · ${aed(order.value, true)}`,
      });
    }
    return () => {
      clearInterval(tick);
      clearTimeout(later);
    };
  }, [running, still, say]);

  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [page]);

  const restock = restockElsewhere + rows.filter(isLow).length;
  const touch = () => onTouch();
  const go = (p: Page) => {
    touch();
    onPage(p);
  };

  return (
    <div className="portal-look flex h-full bg-[#f7f8fa] text-left text-[14px] md:[&_dl>div]:basis-0" onPointerDown={touch} onKeyDown={touch}>
      {/* The menu down the side, as in the portal. */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-white lg:flex">
        <div className="border-b border-border px-5 py-3.5">
          <Logo className="h-6" />
          <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">Nova Home</p>
        </div>
        <nav aria-label="Portal pages" className="space-y-0.5 p-2.5">
          {nav.map(({ label, icon: Icon, page: to }) => {
            const on = to === page;
            return (
              <button
                key={label}
                type="button"
                onClick={() =>
                  to
                    ? go(to)
                    : say({ title: `${label} is in the full portal`, text: "Book a demo and we'll show you all of it." })
                }
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors",
                  on ? "bg-secondary font-semibold" : "text-foreground/80 hover:bg-secondary/60",
                )}
              >
                <Icon aria-hidden className={cn("size-4.5", on ? "text-beam" : "text-foreground/60")} />
                {label}
              </button>
            );
          })}
        </nav>
        <p className="px-5 pt-3 pb-1.5 text-[12px] text-muted-foreground">Your marketplaces</p>
        <ul className="space-y-0.5 px-2.5 text-[13.5px]">
          {(
            [
              ["warehouse", "Main warehouse", 0],
              ["website", "Website", 3],
              ["noon", "Noon", 2],
              ["amazon", "Amazon", 3],
            ] as const
          ).map(([c, name, count]) => (
            <li key={c} className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5">
              <ChannelLogo channel={c} className="size-4.5" /> {name}
              {count > 0 && <span className="ml-auto text-[12px] font-medium text-[#a86b00]">{count}</span>}
            </li>
          ))}
        </ul>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-white px-3 sm:px-5">
          <PanelLeft aria-hidden className="size-4.5 text-foreground/60 max-sm:hidden" />
          <label className="flex h-9 max-w-md min-w-0 flex-1 items-center gap-2 rounded-lg border border-input px-3 text-muted-foreground focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
            <Search aria-hidden className="size-4 shrink-0" />
            <span className="sr-only">Search products or SKUs</span>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (page !== "stock" && page !== "products") onPage("stock");
              }}
              placeholder="Search products or SKUs"
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setFilter("low");
              setQuery("");
              go("stock");
            }}
            className="ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[13.5px] font-medium transition-colors hover:bg-secondary sm:px-3"
          >
            <TriangleAlert aria-hidden className="size-4" />
            <Tick value={restock} />
            <span className="max-sm:hidden">to restock</span>
          </button>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[#121c4a] text-[12px] font-semibold text-white">
            MH
          </span>
        </header>

        {/* What just happened: a new order, or a note about something the demo doesn't do. */}
        <div aria-live="polite" className="pointer-events-none absolute inset-x-3 top-16 z-20 sm:inset-x-auto sm:right-5">
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.key}
                initial={{ opacity: 0, x: 40, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 30, transition: { duration: 0.25 } }}
                transition={{ duration: 0.45, ease }}
                className="flex w-full items-start gap-3 rounded-xl border border-border bg-white p-3 sm:w-72 sm:p-3.5 shadow-[0_18px_40px_-12px_rgb(18_28_74/0.3)]"
              >
                {toast.channel ? (
                  <ChannelLogo channel={toast.channel} className="mt-0.5 size-7 shrink-0" />
                ) : (
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-[#fff1e8] text-beam">
                    <ArrowRight aria-hidden className="size-4" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold">{toast.title}</span>
                  <span className="line-clamp-2 text-[12.5px] text-muted-foreground">{toast.text}</span>
                </span>
                {toast.channel && <span className="mt-1.5 ml-auto size-2 shrink-0 rounded-full bg-beam motion-safe:animate-pulse" />}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <main ref={main} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={page}
              initial={still ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
              transition={{ duration: 0.35, ease }}
            >
              {page === "stock" && (
                <StockPage
                  rows={rows}
                  totals={totals}
                  flash={flash}
                  query={query}
                  setQuery={setQuery}
                  filter={filter}
                  setFilter={setFilter}
                />
              )}
              {page === "orders" && (
                <OrdersPage
                  orders={orders}
                  arrived={arrived.orders}
                  fresh={fresh}
                  onAdd={() => say({ title: "Adding orders by hand", text: "In your portal this opens the new order form." })}
                />
              )}
              {page === "sales" && <SalesPage arrived={arrived} />}
              {page === "markets" && (
                <MarketsPage
                  rows={rows}
                  totals={totals}
                  byPlace={byPlace}
                  arrived={arrived}
                  restock={restock}
                  checking={checking}
                  checkedAt={checkedAt}
                  step={arrived.orders}
                  onAdd={() => say({ title: "Adding a marketplace", text: "Connect Amazon, Noon, Shopify or your website in minutes." })}
                />
              )}
              {page === "products" && (
                <ProductsPage
                  rows={rows}
                  flash={flash}
                  query={query}
                  setQuery={setQuery}
                  restock={restock}
                  auto={auto && !still}
                  onExport={(count) => say({ title: "products.csv", text: `${count} SKUs, ready for Excel in your portal.` })}
                  onAdd={() => say({ title: "Adding a product", text: "In your portal this opens the new product form." })}
                />
              )}
              {page === "reports" && (
                <ReportsPage
                  onDownload={(name) =>
                    say({ title: `${name.toLowerCase()}.csv`, text: "In your portal this downloads, ready for Excel." })
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

const nav: { label: string; icon: LucideIcon; page?: Page }[] = [
  { label: "Dashboard", icon: House },
  { label: "Marketplaces", icon: Store, page: "markets" },
  { label: "Inventory & Stock", icon: Package, page: "stock" },
  { label: "Orders", icon: ShoppingCart, page: "orders" },
  { label: "Products & SKUs", icon: Tag, page: "products" },
  { label: "PPC & Advertising", icon: Megaphone },
  { label: "Sales & Revenue", icon: ChartColumn, page: "sales" },
  { label: "Reports & Growth", icon: TrendingUp, page: "reports" },
  { label: "Settings", icon: Settings },
];

/**
 * A number that counts up from nothing when its page opens, and counts on to the new value, lit orange for a moment,
 * when it changes. `format` writes it out: units, dirhams or a percentage.
 */
function Tick({ value, format = (v: number) => n(Math.round(v)) }: { value: number; format?: (v: number) => string }) {
  const still = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const write = useRef(format);
  write.current = format;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (still) {
      el.textContent = write.current(value);
      shown.current = value;
      return;
    }
    if (from !== null && from !== value) {
      el.animate([{ color: "#ff6a13", transform: "translateY(-3px)" }, { color: getComputedStyle(el.parentElement ?? el).color, transform: "none" }], {
        duration: 1200,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      });
    }
    const run = animate(from ?? 0, value, {
      duration: from === null ? 1.3 : 0.6,
      ease,
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = write.current(v);
      },
    });
    return () => run.stop();
  }, [value, still]);
  return (
    <span ref={ref} className="inline-block tabular-nums">
      {format(still ? value : 0)}
    </span>
  );
}

function Delta({ value, bad = false, unit = "%", children }: { value: number; bad?: boolean; unit?: string; children?: ReactNode }) {
  const good = value >= 0 !== bad;
  const Arrow = value >= 0 ? ArrowUp : ArrowDown;
  return (
    <span>
      <span className={cn("inline-flex items-center gap-0.5 font-medium", good ? "text-ok" : "text-destructive")}>
        <Arrow aria-hidden className="size-3.5" />
        {value > 0 ? "+" : ""}
        {value.toFixed(1)}
        {unit}
      </span>
      {children}
    </span>
  );
}

function Head({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h3 className="text-[1.375rem] font-semibold tracking-tight">{title}</h3>
        <p className="mt-0.5 text-muted-foreground">{text}</p>
      </div>
      <div className="flex shrink-0 gap-2 max-md:hidden">
        {children}
        <span className="flex h-9 items-center gap-2 rounded-lg border border-border bg-white px-3 text-[13px]">
          <Calendar aria-hidden className="size-4 text-foreground/70" />
          <strong className="font-semibold">Last 30 days</strong>
          <ChevronDown aria-hidden className="size-4 text-foreground/60" />
        </span>
      </div>
    </div>
  );
}

const Panel = ({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cn("rounded-xl border border-border bg-white p-4 sm:p-5", className)}>
    <div className="mb-4 flex items-center justify-between gap-3">
      <h4 className="font-semibold">{title}</h4>
      {aside}
    </div>
    {children}
  </section>
);

const Units = ({ value }: { value: number }) => (
  <>
    <Tick value={value} /> <span className="text-base font-medium">units</span>
  </>
);

function StockPage(props: {
  rows: typeof stockRows;
  totals: typeof stockTotals;
  flash: { sku: string; place: Place; key: number } | null;
  query: string;
  setQuery: (q: string) => void;
  filter: "all" | "low" | "out";
  setFilter: (f: "all" | "low" | "out") => void;
}) {
  const { rows, totals, flash, query, setQuery, filter, setFilter } = props;
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!q || `${r.name} ${r.sku} ${r.color?.name ?? ""}`.toLowerCase().includes(q)) &&
      (filter === "all" || (filter === "low" ? isLow(r) : [r.amazon, r.noon, r.website].includes(0))),
  );
  const places: Place[] = ["amazon", "noon", "website", "warehouse"];
  return (
    <>
      <Head title="Inventory & Stock" text="Real-time inventory across all sales channels">
        <span className="flex h-9 items-center gap-2 rounded-lg border border-border bg-white px-3 text-[13px] font-medium">
          <History aria-hidden className="size-4" /> Stock history
        </span>
      </Head>
      <StatGrid>
        <StatCard label="Total stock" value={<Units value={totals.total} />}>
          <Delta value={stockChange.total} />
        </StatCard>
        {(["amazon", "noon", "website"] as const).map((c) => (
          <StatCard key={c} channel={c} label={placeName[c]} value={<Units value={totals[c]} />}>
            <Delta value={stockChange[c]} />
          </StatCard>
        ))}
        <StatCard channel="warehouse" label="Main warehouse" value={<Units value={totals.warehouse} />}>
          <Delta value={stockChange.warehouse} />
        </StatCard>
        <StatCard label="In transit" value={<Units value={totals.transit} />}>
          None 30 days ago
        </StatCard>
      </StatGrid>
      <section className="rounded-xl border border-border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <h4 className="font-semibold">
            Product &amp; SKU stock <span className="font-normal text-muted-foreground">(17 SKUs)</span>
          </h4>
          <div className="flex flex-wrap gap-2">
            <label className="flex h-9 w-52 items-center gap-2 rounded-lg border border-input px-3 text-muted-foreground max-sm:hidden">
              <Search aria-hidden className="size-4" />
              <span className="sr-only">Search the table</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search SKU, product or color"
                className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
            <div role="group" aria-label="Stock" className="flex rounded-lg border border-border p-0.5 text-[13px]">
              {(["all", "low", "out"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "relative rounded-md px-3 py-1.5 font-medium transition-colors",
                    filter === f ? "text-white" : "text-foreground/70 hover:text-foreground",
                  )}
                >
                  {filter === f && <motion.span layoutId="stockFilter" className="absolute inset-0 rounded-md bg-[#121c4a]" transition={{ duration: 0.3, ease }} />}
                  <span className="relative">{f === "all" ? "All" : f === "low" ? "Low" : "Out somewhere"}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] tabular-nums">
            <thead className="text-left text-[12.5px] text-muted-foreground">
              <tr className="border-y border-border">
                <th className="py-2.5 pr-3 pl-5 font-medium">Product</th>
                <th className="px-3 font-medium max-md:hidden">SKU</th>
                <th className="px-3 text-right font-medium">Total</th>
                {places.map((p) => (
                  <th key={p} className={cn("px-3 text-right font-medium whitespace-nowrap", p === "warehouse" && "max-sm:hidden")}>
                    {placeName[p]}
                  </th>
                ))}
                <th className="py-2.5 pr-5 pl-3 font-medium max-lg:hidden">Status</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {shown.map((r) => (
                  <motion.tr
                    key={r.sku}
                    layout="position"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    className="border-b border-border transition-colors last:border-0 hover:bg-[#f7f8fa]"
                  >
                    <td className="py-2.5 pr-3 pl-5">
                      <span className="flex items-center gap-2.5">
                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-[#f7f8fa] text-[12px] font-medium text-muted-foreground">
                          {r.name[0]}
                        </span>
                        <span>
                          <span className="block font-medium whitespace-nowrap">{r.name}</span>
                          {r.color && (
                            <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                              <span aria-hidden className="size-2.5 rounded-full border border-input" style={{ background: r.color.hex }} />
                              {r.color.name}
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 whitespace-nowrap text-foreground/80 max-md:hidden">{r.sku}</td>
                    <td className="px-3 text-right font-semibold">{n(rowTotal(r))}</td>
                    {places.map((p) => {
                      const v = r[p];
                      const hit = flash && flash.sku === r.sku && flash.place === p;
                      return (
                        <td key={p} className={cn("px-3 text-right", p === "warehouse" && "max-sm:hidden")}>
                          <span
                            key={hit ? flash.key : "still"}
                            title={p !== "warehouse" && v <= LOW ? (v ? "Low here" : "Out here") : undefined}
                            className={cn(
                              "inline-block rounded-md px-1.5 py-0.5",
                              p !== "warehouse" && !v && "font-semibold text-destructive",
                              p !== "warehouse" && v > 0 && v <= LOW && "font-semibold text-[#a86b00]",
                              hit && "animate-[cellhit_1.6s_ease-out]",
                            )}
                          >
                            {n(v)}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pr-5 pl-3 max-lg:hidden">
                      <StockLevelTag level={stockLevel({ stock: rowTotal(r), lowStockAt: LOW })} />
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
          {!shown.length && <p className="px-5 py-10 text-center text-muted-foreground">No SKUs match.</p>}
        </div>
      </section>
    </>
  );
}

function OrdersPage({ orders, arrived, fresh, onAdd }: { orders: Order[]; arrived: number; fresh: string | null; onAdd: () => void }) {
  const counts = { ...orderCounts, new: orderCounts.new + arrived };
  const total = 788 + arrived;
  const daily = dailyOrders.map((v, i) => (i === dailyOrders.length - 1 ? v + arrived : v));
  return (
    <>
      <Head title="Orders" text="Manage and track all marketplace and website orders in one place.">
        <button
          type="button"
          onClick={onAdd}
          className="order-last flex h-9 items-center gap-1.5 rounded-lg bg-[#121c4a] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#1d2a63]"
        >
          <Plus aria-hidden className="size-4" /> Add order <ChevronDown aria-hidden className="size-4" />
        </button>
      </Head>
      <StatGrid>
        <StatCard label="Total orders" value={<Tick value={total} />}>
          <Delta value={20.9}> vs. previous 30 days</Delta>
        </StatCard>
        <StatCard label="Pending orders" value={<Tick value={counts.new} />}>
          None in the previous 30 days
        </StatCard>
        <StatCard label="Shipped orders" value={<Tick value={counts.shipped} />}>
          None in the previous 30 days
        </StatCard>
        <StatCard label="Delivered orders" value={<Tick value={counts.delivered} />}>
          <Delta value={9.6} />
        </StatCard>
        <StatCard label="Cancelled orders" value={<Tick value={counts.cancelled} />}>
          <Delta value={20.0} bad />
        </StatCard>
        <StatCard label="Return rate" value={<Tick value={(counts.returned / total) * 100} format={(v) => `${v.toFixed(1)}%`} />}>
          ({counts.returned} returns)
        </StatCard>
      </StatGrid>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Order progress">
          <OrderFunnel counts={counts} />
        </Panel>
        <Panel
          title="Daily orders trend"
          aside={
            <span className="text-[13px] text-muted-foreground">
              Average a day: <strong className="text-foreground">{Math.round(daily.reduce((a, b) => a + b, 0) / daily.length)}</strong>
            </span>
          }
        >
          <Trend series={[{ name: "Orders", values: daily, color: "#2f49b8", fill: true }]} format={(v) => n(Math.round(v))} />
        </Panel>
      </div>
      <Panel
        title="Recent orders"
        className="mt-5"
        aside={
          <span className="flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] font-medium">
            View all orders <ArrowRight aria-hidden className="size-3.5" />
          </span>
        }
      >
        <div className="-mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full text-[13.5px]">
            <thead className="text-left text-[12.5px] text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Order ID</th>
                <th className="px-3 font-medium max-md:hidden">Date</th>
                <th className="px-3 font-medium">Marketplace</th>
                <th className="px-3 font-medium max-xl:hidden">Customer region</th>
                <th className="px-3 text-right font-medium">Value</th>
                <th className="py-2.5 pr-4 pl-3 font-medium sm:pr-5">Status</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {orders.map((o) => (
                  <motion.tr
                    key={o.id}
                    layout="position"
                    initial={{ opacity: 0, backgroundColor: "#fff1e8" }}
                    animate={{ opacity: 1, backgroundColor: o.id === fresh ? ["#fff1e8", "#ffffff"] : "#ffffff" }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.6, ease }}
                    className="border-b border-border last:border-0"
                  >
                    <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                      <span className="block font-medium whitespace-nowrap">{o.id}</span>
                      <span className="block max-w-56 truncate text-[12.5px] text-muted-foreground">
                        {o.items}
                        {o.more ? ` and ${o.more} more` : ""}
                      </span>
                    </td>
                    <td className="px-3 whitespace-nowrap max-md:hidden">{o.date}</td>
                    <td className="px-3">
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <ChannelLogo channel={o.channel} className="size-6" /> {placeName[o.channel as Place]}
                      </span>
                    </td>
                    <td className="px-3 whitespace-nowrap max-xl:hidden">
                      {flag(o.region.code)} {o.region.place}
                    </td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums">{aed(o.value, true)}</td>
                    <td className="py-2.5 pr-4 pl-3 sm:pr-5">
                      <OrderStatusTag status={o.status} />
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

function SalesPage({ arrived }: { arrived: { orders: number; revenue: number; units: number } }) {
  const [hot, setHot] = useState<Channel | null>(null);
  const revenue = salesTotals.revenue + arrived.revenue;
  const units = salesTotals.units + arrived.units;
  const channelTotal = byChannel.reduce((s, c) => s + c.revenue, 0);
  return (
    <>
      <Head title="Sales & Revenue" text="Track sales, revenue, profit and performance across all channels.">
        <span className="flex h-9 items-center gap-2 rounded-lg border border-border bg-white px-3 text-[13px] font-medium">
          <Layers aria-hidden className="size-4" /> All marketplaces <ChevronDown aria-hidden className="size-4 text-foreground/60" />
        </span>
      </Head>
      <StatGrid>
        <StatCard label="Total revenue" value={<Tick value={revenue} format={(v) => aed(Math.round(v))} />}>
          <Delta value={22.1}> vs. previous 30 days</Delta>
        </StatCard>
        <StatCard label="Units sold" value={<Tick value={units} />}>
          <Delta value={20.9} />
        </StatCard>
        <StatCard label="Average order value" value={<Tick value={163.8} format={(v) => aed(v, true)} />}>
          <Delta value={1.0} />
        </StatCard>
        <StatCard label="Gross profit" value={<Tick value={salesTotals.profit} format={(v) => aed(Math.round(v))} />}>
          <Delta value={21.7} />
        </StatCard>
        <StatCard label="Gross margin" value={<Tick value={salesTotals.margin} format={(v) => `${v.toFixed(1)}%`} />}>
          <Delta value={-0.2} unit=" pp" />
        </StatCard>
      </StatGrid>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Revenue trend (AED)">
          <Trend
            series={[
              { name: "This period", values: dailyRevenue, color: "#2f49b8", fill: true },
              { name: "Previous period", values: previousRevenue, color: "#9aa0b4", dashed: true },
            ]}
            format={(v) => aed(Math.round(v))}
          />
          <p className="mt-3 flex justify-center gap-5 text-[12.5px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#2f49b8]" /> This period
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#9aa0b4]" /> Previous period
            </span>
          </p>
        </Panel>
        <Panel title="Revenue by channel">
          <ul className="space-y-6">
            {byChannel.map((c, i) => (
              <li key={c.channel} onPointerEnter={() => setHot(c.channel)} onPointerLeave={() => setHot(null)} className={cn("transition-opacity", hot && hot !== c.channel && "opacity-45")}>
                <p className="mb-2.5 flex items-center gap-2.5">
                  <ChannelLogo channel={c.channel} className="size-6" />
                  {c.name}
                  <span className="ml-auto tabular-nums">
                    <strong className="font-semibold">{aed(c.revenue)}</strong>{" "}
                    <span className="text-muted-foreground">({((c.revenue / channelTotal) * 100).toFixed(1)}%)</span>
                  </span>
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: c.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(c.revenue / byChannel[0].revenue) * 100}%` }}
                    transition={{ duration: 1, ease, delay: 0.15 + i * 0.12 }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function ReportsPage({ onDownload }: { onDownload: (name: string) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const top = 120;
  return (
    <>
      <Head title="Reports & Growth" text="See how the business is growing, what is driving it, and download the figures." />
      <StatGrid>
        {growth.map((g) => (
          <StatCard key={g.label} label={g.label} value={<span className="text-ok">↑ <Tick value={g.value} format={(v) => `+${v.toFixed(1)}%`} /></span>}>
            {g.note}
          </StatCard>
        ))}
        <StatCard label="Best month" value={<Tick value={119213} format={(v) => aed(Math.round(v))} />}>
          November 2026
        </StatCard>
      </StatGrid>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Revenue by month (AED)">
          <div className="relative flex h-60 items-end gap-1.5 border-b border-border pt-6 sm:gap-2.5" onPointerLeave={() => setHot(null)}>
            {months.map(([m, v], i) => (
              <div key={m} className="flex h-full flex-1 flex-col items-center justify-end" onPointerEnter={() => setHot(i)}>
                <span className={cn("mb-1 text-[11px] font-semibold tabular-nums transition-opacity max-sm:hidden", hot !== null && hot !== i && "opacity-30")}>
                  {v}K
                </span>
                <motion.div
                  className={cn(
                    "w-full origin-bottom rounded-t-[4px] transition-colors",
                    i === months.length - 1 ? "bg-[#a9b6ee]" : "bg-[#3f5fd6]",
                    hot === i && "bg-[#2f49b8]",
                    hot !== null && hot !== i && "opacity-40",
                  )}
                  style={{ height: `${(v / top) * 100}%` }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.7, ease, delay: 0.05 * i }}
                />
              </div>
            ))}
            {hot !== null && (
              <span className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-lg bg-[#121c4a] px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-white">
                {months[hot][0]} 2026: AED {months[hot][1]}K{hot === months.length - 1 ? ", so far" : ""}
              </span>
            )}
          </div>
          <div className="mt-2 flex gap-1.5 text-center text-[11.5px] text-muted-foreground sm:gap-2.5">
            {months.map(([m]) => (
              <span key={m} className="flex-1">
                {m.slice(0, 3)}
              </span>
            ))}
          </div>
          <p className="mt-3 text-[12.5px] text-muted-foreground">December 2026 is paler because it isn&apos;t over yet.</p>
        </Panel>
        <Panel title="Download reports">
          <ul className="divide-y divide-border">
            {downloads.map((d) => (
              <li key={d.name} className="flex items-center gap-3 py-3 first:pt-0">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.name}</span>
                  <span className="block truncate text-[12.5px] text-muted-foreground">{d.text}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onDownload(d.name)}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[13px] font-medium transition-colors hover:bg-secondary active:scale-95"
                >
                  <Download aria-hidden className="size-3.5" /> CSV
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

const selling = ["amazon", "noon", "website"] as const;
/** The worst level of a SKU across the places it sells. */
const worst = (r: (typeof stockRows)[number]) =>
  selling.some((p) => r[p] === 0) ? "out" : selling.some((p) => r[p] <= LOW) ? "low" : "ok";
const levelStyle = { ok: "bg-ok-soft text-ok", low: "bg-low-soft text-low-text", out: "bg-out-soft text-destructive" };

function MarketsPage(props: {
  rows: typeof stockRows;
  totals: typeof stockTotals;
  byPlace: Record<Place, { sales: number; units: number; revenue: number }>;
  arrived: { orders: number; revenue: number; units: number };
  restock: number;
  checking: Place | null;
  checkedAt: Record<Place, number>;
  step: number;
  onAdd: () => void;
}) {
  const { rows, totals, byPlace, arrived, restock, checking, checkedAt, step, onAdd } = props;
  const out = rows.filter((r) => worst(r) === "out").length;
  // Stock health: each product's SKUs, counted in each place it sells.
  const products = [...Map.groupBy(rows, (r) => r.name)].map(([name, group]) => {
    const listings = group.flatMap((r) => selling.map((p) => r[p]));
    const low = listings.filter((v) => v > 0 && v <= LOW).length;
    const none = listings.filter((v) => v === 0).length;
    return { name, skus: group.length, listings: listings.length, ok: listings.length - low - none, low, none };
  });
  const when = (p: Place) => {
    const at = checkedAt[p];
    if (at < 0) return `${-at} min ago`;
    return at >= step ? "just now" : "a moment ago";
  };
  return (
    <>
      <Head title="Marketplace performance" text="Sales and stock across everywhere you sell.">
        <button
          type="button"
          onClick={onAdd}
          className="order-last flex h-9 items-center gap-1.5 rounded-lg bg-[#121c4a] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#1d2a63]"
        >
          <Plus aria-hidden className="size-4" /> Add marketplace
        </button>
      </Head>
      <StatGrid>
        <StatCard label="Revenue" value={<Tick value={salesTotals.revenue + arrived.revenue} format={(v) => aed(Math.round(v))} />}>
          <Delta value={22.1} />
        </StatCard>
        <StatCard label="Sales recorded" value={<Tick value={764 + arrived.orders} />}>
          <Delta value={20.9} />
        </StatCard>
        <StatCard label="Units sold" value={<Tick value={salesTotals.units + arrived.units} />}>
          <Delta value={20.9} />
        </StatCard>
        <StatCard label="Units in stock" value={<Tick value={totals.total} />}>
          68 SKUs
        </StatCard>
        <StatCard label="To restock" value={<Tick value={restock} />}>
          {out} out, {restock - out} low
        </StatCard>
      </StatGrid>
      <ul className="mb-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {markets.map((m) => {
          const live = byPlace[m.place];
          const toRestock = m.place === "warehouse" ? 0 : rows.filter((r) => r[m.place] <= LOW).length + m.elsewhere;
          const busy = checking === m.place;
          const store = m.place !== "warehouse";
          return (
            <li key={m.place}>
              <motion.div
                animate={{ boxShadow: busy ? "0 0 0 2px rgb(255 106 19 / 0.55), 0 12px 30px -12px rgb(255 106 19 / 0.45)" : "0 0 0 1px #e4e6ec" }}
                transition={{ duration: 0.4 }}
                className="h-full rounded-xl bg-white"
              >
                <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
                  <ChannelLogo channel={m.place} className="size-9" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.name}</p>
                    <span
                      className={cn(
                        "inline-flex rounded-md px-1.5 py-0.5 text-[12px] font-medium",
                        toRestock ? "bg-low-soft text-low-text" : "bg-accent text-link",
                      )}
                    >
                      {toRestock ? `${toRestock} to restock` : "Nothing to restock"}
                    </span>
                  </div>
                  <ChevronRight aria-hidden className="ml-auto size-5 shrink-0 text-muted-foreground" />
                </div>
                <dl className="divide-y divide-border px-4 py-1 text-[13.5px]">
                  {(
                    [
                      ["Revenue", store ? aed(m.revenue + live.revenue) : "Stock only", store ? m.revenue + live.revenue : null],
                      ["Sales recorded", store ? n(m.sales + live.sales) : "–", store ? m.sales + live.sales : null],
                      ["Units sold", store ? n(m.units + live.units) : "–", store ? m.units + live.units : null],
                      ["SKUs", n(m.skus), m.skus],
                      ["Current stock", n(totals[m.place]), totals[m.place]],
                    ] as const
                  ).map(([label, text, value]) => (
                    <div key={label} className="flex justify-between gap-3 py-2">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-semibold">
                        {value === null ? (
                          text
                        ) : (
                          <Tick value={value} format={label === "Revenue" ? (v) => aed(Math.round(v)) : undefined} />
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
                {/* Each store is checked for new orders by itself. Stoklix only reads it. */}
                <p className="flex items-center gap-1.5 border-t border-border px-4 py-2.5 text-[12.5px] text-muted-foreground">
                  {!store ? (
                    "Your own stock, counted here"
                  ) : busy ? (
                    <>
                      <LoaderCircle aria-hidden className="size-3.5 animate-spin text-beam" />
                      <span className="font-medium text-foreground">Checking for new orders…</span>
                    </>
                  ) : (
                    <>
                      <Check aria-hidden className="size-3.5 text-ok" /> Up to date · checked {when(m.place)}
                    </>
                  )}
                </p>
              </motion.div>
            </li>
          );
        })}
      </ul>
      <Panel title="Stock health" aside={<span className="flex items-center gap-1 text-[13px] font-medium text-link">View all products <ArrowRight aria-hidden className="size-3.5" /></span>}>
        <div className="-mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full text-[13.5px] tabular-nums">
            <thead className="text-[12.5px] text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2.5 pr-3 pl-4 text-left font-medium sm:pl-5">Product</th>
                <th className="px-3 font-medium">SKUs</th>
                <th className="px-3 font-medium">In stock</th>
                <th className="px-3 font-medium">Low</th>
                <th className="px-3 font-medium">Out</th>
                <th className="py-2.5 pr-4 pl-3 font-medium sm:pr-5 max-sm:hidden">Health</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.name} className="border-b border-border text-center transition-colors last:border-0 hover:bg-[#f7f8fa]">
                  <td className="py-2.5 pr-3 pl-4 text-left font-semibold whitespace-nowrap sm:pl-5">{p.name}</td>
                  <td className="px-3">{p.skus}</td>
                  <td className="px-3 font-semibold text-link">{p.ok}</td>
                  <td className={cn("px-3", p.low && "font-semibold text-low-text")}>{p.low}</td>
                  <td className={cn("px-3", p.none && "font-semibold text-destructive")}>{p.none}</td>
                  <td className="py-2.5 pr-4 pl-3 sm:pr-5 max-sm:hidden">
                    <span className="flex h-2 w-28 overflow-hidden rounded-full bg-secondary" title={`${Math.round((p.ok / p.listings) * 100)}% in stock`}>
                      <motion.span className="h-full bg-[#3f5fd6]" animate={{ width: `${(p.ok / p.listings) * 100}%` }} transition={{ duration: 0.8, ease }} />
                      <motion.span className="h-full bg-[#ffc53d]" animate={{ width: `${(p.low / p.listings) * 100}%` }} transition={{ duration: 0.8, ease }} />
                      <motion.span className="h-full bg-[#e5533d]" animate={{ width: `${(p.none / p.listings) * 100}%` }} transition={{ duration: 0.8, ease }} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

function ProductsPage(props: {
  rows: typeof stockRows;
  flash: { sku: string; place: Place; key: number } | null;
  query: string;
  setQuery: (q: string) => void;
  restock: number;
  auto: boolean;
  onExport: (count: number) => void;
  onAdd: () => void;
}) {
  const { rows, flash, query, setQuery, restock, auto, onExport, onAdd } = props;
  const [where, setWhere] = useState<"all" | (typeof selling)[number]>("all");
  const [level, setLevel] = useState<"all" | "low" | "out">("all");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // While the tour plays by itself, it picks the two SKUs running low, to show what picking does.
  useEffect(() => {
    if (!auto) return;
    const a = window.setTimeout(() => setPicked(new Set(["KNF-20"])), 1800);
    const b = window.setTimeout(() => setPicked(new Set(["KNF-20", "LMP-LED"])), 2700);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [auto]);
  const q = query.trim().toLowerCase();
  const stockOf = (r: (typeof rows)[number]) => (where === "all" ? r.amazon + r.noon + r.website : r[where]);
  const levelOf = (r: (typeof rows)[number]) => {
    if (where === "all") return worst(r);
    const v = r[where];
    return v === 0 ? "out" : v <= LOW ? "low" : "ok";
  };
  const shown = rows.filter(
    (r) =>
      (!q || `${r.name} ${r.sku} ${r.color?.name ?? ""}`.toLowerCase().includes(q)) &&
      (level === "all" || levelOf(r) === level || (level === "low" && levelOf(r) === "out")),
  );
  const chosen = shown.filter((r) => picked.has(r.sku));
  const out = rows.filter((r) => worst(r) === "out").length;
  const toggle = (sku: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(sku)) next.delete(sku);
      else next.add(sku);
      return next;
    });
  const pill = (on: boolean) =>
    cn("rounded-md px-2.5 py-1.5 font-medium transition-colors", on ? "bg-[#121c4a] text-white" : "text-foreground/70 hover:text-foreground");
  return (
    <>
      <Head title="Products & SKUs" text="Products, colors, sizes, prices and stock in one place.">
        <button
          type="button"
          onClick={onAdd}
          className="order-last flex h-9 items-center gap-1.5 rounded-lg bg-[#121c4a] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#1d2a63]"
        >
          <Plus aria-hidden className="size-4" /> Add product
        </button>
      </Head>
      <StatGrid>
        <StatCard label="Products" value={<Tick value={12} />}>
          Archived ones not counted
        </StatCard>
        <StatCard label="SKUs" value={<Tick value={17} />}>
          Across every place you sell
        </StatCard>
        <StatCard label="Low stock SKUs" value={<Tick value={restock - out} />}>
          {Math.round(((restock - out) / 17) * 100)}% of SKUs
        </StatCard>
        <StatCard label="Out of stock SKUs" value={<Tick value={out} />}>
          {Math.round((out / 17) * 100)}% of SKUs
        </StatCard>
        <StatCard label="Marketplaces" value={<Tick value={4} />}>
          <span className="flex gap-1.5">
            {(["amazon", "noon", "website", "warehouse"] as const).map((c) => (
              <ChannelLogo key={c} channel={c} className="size-5" />
            ))}
          </span>
        </StatCard>
      </StatGrid>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px]">
        <label className="flex h-9 w-56 items-center gap-2 rounded-lg border border-input bg-white px-3 text-muted-foreground max-sm:w-full">
          <Search aria-hidden className="size-4" />
          <span className="sr-only">Search products</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKU, product or color"
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <div role="group" aria-label="Marketplace" className="flex rounded-lg border border-border bg-white p-0.5">
          {(["all", ...selling] as const).map((p) => (
            <button key={p} type="button" aria-pressed={where === p} onClick={() => setWhere(p)} className={cn(pill(where === p), "flex items-center gap-1.5")}>
              {p !== "all" && <ChannelLogo channel={p} className="size-4" />}
              {p === "all" ? "All" : placeName[p]}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Stock" className="flex rounded-lg border border-border bg-white p-0.5">
          {(["all", "low", "out"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={pill(level === l)}>
              {l === "all" ? "Any stock" : l === "low" ? "Low" : "Out"}
            </button>
          ))}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {chosen.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease }}
            className="overflow-hidden"
          >
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#121c4a]/25 bg-accent px-4 py-2">
              <p className="mr-auto font-medium">
                {chosen.length} SKU{chosen.length === 1 ? "" : "s"} selected
              </p>
              <button
                type="button"
                onClick={() => onExport(chosen.length)}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-[#121c4a] px-3 text-[13px] font-medium text-white"
              >
                <Download aria-hidden className="size-3.5" /> Export CSV
              </button>
              <button type="button" onClick={() => setPicked(new Set())} className="h-8 rounded-lg px-3 text-[13px] font-medium hover:bg-white">
                Clear selection
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <section className="overflow-x-auto rounded-xl border border-border bg-white">
        <table className="w-full text-[13.5px] tabular-nums">
          <thead className="text-left text-[12.5px] text-muted-foreground">
            <tr className="border-b border-border">
              <th className="w-10 py-3 pl-4 sm:pl-5">
                <Box
                  label="Select every SKU shown"
                  on={chosen.length > 0 && chosen.length === shown.length}
                  some={chosen.length > 0 && chosen.length < shown.length}
                  onClick={() => setPicked(chosen.length === shown.length ? new Set() : new Set(shown.map((r) => r.sku)))}
                />
              </th>
              <th className="px-3 font-medium">Product</th>
              <th className="px-3 font-medium max-md:hidden">SKU</th>
              <th className="px-3 font-medium max-lg:hidden">Listed on</th>
              <th className="px-3 text-center font-medium">Stock</th>
              <th className="px-3 text-right font-medium max-sm:hidden">Unit cost</th>
              <th className="py-3 pr-4 pl-3 text-right font-medium sm:pr-5">Price (AED)</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const on = picked.has(r.sku);
              const lvl = levelOf(r);
              const hit = flash && flash.sku === r.sku && (where === "all" || where === flash.place);
              return (
                <tr
                  key={r.sku}
                  onClick={() => toggle(r.sku)}
                  className={cn("cursor-pointer border-b border-border transition-colors last:border-0", on ? "bg-accent" : "hover:bg-[#f7f8fa]")}
                >
                  <td className="py-2.5 pl-4 sm:pl-5">
                    <Box label={`Select ${r.sku}`} on={on} onClick={() => toggle(r.sku)} />
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2.5">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-[#f7f8fa] text-[12px] font-medium text-muted-foreground">
                        {r.name[0]}
                      </span>
                      <span>
                        <span className="block font-medium whitespace-nowrap">{r.name}</span>
                        {r.color && (
                          <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                            <span aria-hidden className="size-2.5 rounded-full border border-input" style={{ background: r.color.hex }} />
                            {r.color.name}
                          </span>
                        )}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 whitespace-nowrap text-foreground/80 max-md:hidden">{r.sku}</td>
                  <td className="px-3 max-lg:hidden">
                    <span className="flex gap-2.5">
                      {selling.map((p) => (
                        <span key={p} title={`${placeName[p]}: ${r[p]}`} className={cn("flex items-center gap-1 text-[12.5px]", where !== "all" && where !== p && "opacity-35")}>
                          <ChannelLogo channel={p} className="size-4" />
                          <span className={cn(r[p] === 0 ? "font-semibold text-destructive" : r[p] <= LOW ? "font-semibold text-[#a86b00]" : "text-muted-foreground")}>
                            {r[p]}
                          </span>
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className="px-3 text-center">
                    <span
                      key={hit ? flash.key : "still"}
                      title={lvl === "ok" ? "In stock" : lvl === "low" ? "Low somewhere" : "Out somewhere"}
                      className={cn(
                        "inline-flex min-w-16 justify-center rounded-md px-2 py-1 font-semibold",
                        levelStyle[lvl],
                        hit && "animate-[cellhit_1.6s_ease-out]",
                      )}
                    >
                      {n(stockOf(r))}
                    </span>
                  </td>
                  <td className="px-3 text-right text-foreground/80 max-sm:hidden">{prices[r.sku].cost.toFixed(2)}</td>
                  <td className="py-2.5 pr-4 pl-3 text-right font-medium sm:pr-5">{prices[r.sku].price.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shown.length && <p className="px-5 py-10 text-center text-muted-foreground">No products match.</p>}
      </section>
    </>
  );
}

/** A checkbox, drawn the way the portal draws them. */
function Box({ label, on, some, onClick }: { label: string; on: boolean; some?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={some ? "mixed" : on}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "grid size-4.5 place-items-center rounded-[5px] border transition-colors",
        on || some ? "border-[#121c4a] bg-[#121c4a] text-white" : "border-input bg-white hover:border-foreground/40",
      )}
    >
      {on ? <Check aria-hidden className="size-3" strokeWidth={3} /> : some ? <span className="h-0.5 w-2 rounded bg-white" /> : null}
    </button>
  );
}

type Series = { name: string; values: number[]; color: string; fill?: boolean; dashed?: boolean };

/** A smooth line through the points, from Catmull-Rom curves. */
function curve(points: [number, number][]) {
  return points
    .map(([x, y], i) => {
      if (!i) return `M${x},${y}`;
      const [x0, y0] = points[i - 2] ?? points[i - 1];
      const [x1, y1] = points[i - 1];
      const [x3, y3] = points[i + 1] ?? [x, y];
      return `C${x1 + (x - x0) / 6},${y1 + (y - y0) / 6} ${x - (x3 - x1) / 6},${y - (y3 - y1) / 6} ${x},${y}`;
    })
    .join("");
}

/** A top for the scale that reads well, split in four. */
function niceTop(max: number) {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 1.5, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw)!;
  return step * 4;
}

/** A line chart for the days of the period, with a line and a note that follow the pointer. */
function Trend({ series, format }: { series: Series[]; format: (v: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const count = series[0].values.length;
  const top = useMemo(() => niceTop(Math.max(...series.flatMap((s) => s.values))), [series]);
  const W = 600;
  const H = 200;
  const x = (i: number) => (i / (count - 1)) * W;
  const y = (v: number) => H - (v / top) * H;
  const short = (v: number) => (v >= 1000 ? `${v / 1000}K` : `${v}`);
  return (
    <div className="flex gap-2 text-[12px] text-muted-foreground">
      <div className="flex h-[200px] flex-col justify-between py-0 text-right tabular-nums" aria-hidden>
        {[4, 3, 2, 1, 0].map((k) => (
          <span key={k} className="-my-1.5 w-8">
            {short((top / 4) * k)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div
          className="relative h-[200px] cursor-crosshair touch-none"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setAt(Math.min(count - 1, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (count - 1)))));
          }}
          onPointerLeave={() => setAt(null)}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {[0, 1, 2, 3, 4].map((k) => (
              <line key={k} x1={0} x2={W} y1={(H / 4) * k} y2={(H / 4) * k} stroke="#eceef3" vectorEffect="non-scaling-stroke" />
            ))}
            {series.toReversed().map((s) => {
              const d = curve(s.values.map((v, i) => [x(i), y(v)]));
              return (
                <g key={s.name}>
                  {s.fill && (
                    <motion.path
                      d={`${d}L${W},${H}L0,${H}Z`}
                      fill={s.color}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.08 }}
                      transition={{ duration: 0.8, delay: 0.6 }}
                    />
                  )}
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeDasharray={s.dashed ? "5 5" : undefined}
                    vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.2, ease: "easeInOut" }}
                  />
                </g>
              );
            })}
            {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={H} stroke="#c9cdd8" vectorEffect="non-scaling-stroke" />}
          </svg>
          {at !== null && (
            <>
              {series.map((s) => (
                <span
                  key={s.name}
                  className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                  style={{ left: `${(at / (count - 1)) * 100}%`, top: `${(y(s.values[at]) / H) * 100}%`, background: s.color }}
                />
              ))}
              <span
                className={cn(
                  "pointer-events-none absolute top-1 z-10 rounded-lg border border-border bg-white px-3 py-2 text-[12px] whitespace-nowrap text-foreground shadow-lg",
                  at > count / 2 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
                )}
                style={{ left: `${(at / (count - 1)) * 100}%` }}
              >
                <strong className="mb-1 block font-semibold">{dayLabels[at]}</strong>
                {series.map((s) => (
                  <span key={s.name} className="flex items-center gap-2">
                    <span className="size-2 rounded-sm" style={{ background: s.color }} />
                    {s.name}
                    <strong className="ml-auto pl-3 font-semibold tabular-nums">{format(s.values[at])}</strong>
                  </span>
                ))}
              </span>
            </>
          )}
        </div>
        <div aria-hidden className="mt-2 flex justify-between">
          {[0, 5, 10, 15, 20, 25, 29].map((i) => (
            <span key={i}>{dayLabels[i]}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
