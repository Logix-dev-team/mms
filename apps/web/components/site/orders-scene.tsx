"use client";

import { AnimatePresence, type MotionValue, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ChannelLogo } from "@/components/channel";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";

const ease = [0.16, 1, 0.3, 1] as const;

type Store = "amazon" | "noon" | "website";

const storeName: Record<Store, string> = { amazon: "Amazon", noon: "Noon", website: "Website" };

/** Six orders from the sample shop, in the order they land in Stoklix. */
const orders: { store: Store; product: string; price: number }[] = [
  { store: "amazon", product: "Chef Knife 20 cm", price: 195 },
  { store: "noon", product: "Cast Iron Skillet 26 cm", price: 249 },
  { store: "website", product: "LED Desk Lamp", price: 159 },
  { store: "amazon", product: "Bamboo Cutting Board", price: 89 },
  { store: "noon", product: "Ceramic Mug, Set of 4", price: 120 },
  { store: "website", product: "Cotton Bath Towel", price: 65 },
];

/** Units left across every store and the warehouse before the first of these orders. */
const STOCK_BEFORE = 1240;

/**
 * Where things sit on the stage. A store's list is centred on a point given in percent of the stage;
 * its two orders sit a few pixels from that point. On a phone the lists are stacked and their orders overlap like a deck.
 */
type Layout = {
  name: "wide" | "narrow";
  panels: Record<Store, [number, number]>;
  cards: [[number, number, number], [number, number, number]]; // dx px, dy px, scale
  panel: { w: number; h: number };
  rowH: number;
  /** The size the stage is drawn at; it is scaled down to fit the space left on screen. */
  size: [number, number];
  screenW: number;
};

const wide: Layout = {
  name: "wide",
  panels: { amazon: [17, 30], noon: [83, 30], website: [50, 80] },
  cards: [
    [0, -10, 1],
    [0, 52, 1],
  ],
  panel: { w: 248, h: 168 },
  rowH: 46,
  size: [1040, 560],
  screenW: 480,
};

const narrow: Layout = {
  name: "narrow",
  panels: { amazon: [50, 17], noon: [50, 50], website: [50, 83] },
  cards: [
    [0, 8, 1],
    [0, 18, 0.94],
  ],
  panel: { w: 236, h: 108 },
  rowH: 40,
  size: [340, 480],
  screenW: 332,
};

/** When each order leaves its store and when it lands, as parts of the scroll through the section. */
const leaves = (i: number) => 0.12 + i * 0.06;
const lands = (i: number) => leaves(i) + 0.2;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const aed = (n: number) => `AED ${n.toLocaleString("en-US")}`;

const steps = [
  "Amazon, Noon and your website each keep their own list of orders.",
  "Stoklix brings every order into one list, the moment it comes in.",
  "Each sale comes out of one stock count, wherever it sold.",
];

/**
 * Orders scattered over three stores fly into one Stoklix screen as the visitor scrolls. The section is tall and the
 * scene stays pinned while the scroll plays it; with reduced motion it shows the finished screen.
 */
export function OrdersScene() {
  const still = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: root, offset: ["start start", "end end"] });
  // Passed through a function so that motion keeps it in JavaScript: its browser scroll timeline would measure the
  // whole page instead of this section, and the fades would run at the wrong time.
  const through = useTransform(scrollYProgress, (v) => v);
  const done = useMotionValue(1);
  const p = still ? done : through;

  const [layout, setLayout] = useState<Layout>(wide);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 639px)");
    const pick = () => setLayout(phone.matches ? narrow : wide);
    pick();
    phone.addEventListener("change", pick);
    return () => phone.removeEventListener("change", pick);
  }, []);

  // Scale the stage so the whole of it fits between the words and the bottom of the screen.
  const stage = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const measure = () => {
      const [w, h] = layout.size;
      setFit(Math.min(1, box.clientWidth / w, box.clientHeight / h));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [layout]);

  const [step, setStep] = useState(0);
  const [landed, setLanded] = useState(0);
  const follow = (v: number) => {
    setStep(v < 0.14 ? 0 : v < 0.66 ? 1 : 2);
    setLanded(orders.filter((_, i) => v >= lands(i) - 0.01).length);
  };
  useMotionValueEvent(p, "change", follow);
  useEffect(() => follow(p.get()), [p]); // eslint-disable-line react-hooks/exhaustive-deps

  const panelFade = useTransform(p, [0.12, 0.46], [1, 0]);
  const panelScale = useTransform(p, [0.12, 0.46], [1, 0.88]);
  const panelBlur = useTransform(p, [0.12, 0.46], ["blur(0px)", "blur(6px)"]);
  const screenFade = useTransform(p, [0.08, 0.28], [0, 1]);
  const screenScale = useTransform(p, [0.08, 0.32], [0.88, 1]);
  const glow = useTransform(p, [0.6, 0.85], [0, 1]);
  const bar = useTransform(p, [0, 1], [0, 1]);

  const sold = orders.slice(0, landed).length;

  return (
    <section ref={root} aria-labelledby="orders-scene-title" className={cn("relative", still ? "" : "h-[240vh] sm:h-[280vh]")}>
      <div className={cn("flex flex-col overflow-hidden", still ? "h-[44rem]" : "sticky top-0 h-svh")}>
        {/* What the scene is saying right now. */}
        <div className="mx-auto w-full max-w-3xl shrink-0 px-5 pt-[calc(4.5rem+1rem)] text-center sm:px-8 sm:pt-[calc(4.5rem+2.5rem)]">
          <h2 id="orders-scene-title" className="shine pb-1 font-display text-[clamp(1.9rem,4.2vw,3.5rem)] leading-[1.05] text-balance">
            Three order lists become one
          </h2>
          <div className="relative mx-auto mt-3 h-[3.4em] max-w-xl text-[15px] leading-snug text-night/65 sm:mt-4 sm:h-[3em] sm:text-lg">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={step}
                aria-live="polite"
                className="absolute inset-x-0 top-0"
                initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -10, filter: "blur(6px)", transition: { duration: 0.2 } }}
                transition={{ duration: 0.5, ease }}
              >
                {steps[step]}
              </motion.p>
            </AnimatePresence>
          </div>
          <div aria-hidden className="mx-auto mt-1 flex w-fit gap-1.5">
            {steps.map((_, i) => (
              <span key={i} className={cn("h-1 rounded-full transition-all duration-500", i === step ? "w-6 bg-beam" : "w-1.5 bg-glass/20")} />
            ))}
          </div>
        </div>

        {/* The stage. Everything on it is a picture of the words above, so screen readers skip it. */}
        <div ref={stage} aria-hidden className="relative mx-auto mt-3 mb-5 w-full max-w-6xl min-h-0 flex-1 sm:mt-6 sm:mb-10">
          <div
            className="absolute top-1/2 left-1/2"
            style={{ width: layout.size[0], height: layout.size[1], transform: `translate(-50%, -50%) scale(${fit})` }}
          >
            {/* One soft orange light under the screen, stronger once every order is in. */}
            <motion.div
              style={{ opacity: glow }}
              className="absolute top-1/2 left-1/2 -z-10 h-[70%] w-[70%] -translate-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_106_19/0.28),transparent)] blur-2xl"
            />

            {(Object.keys(storeName) as Store[]).map((store) => (
              <motion.div
                key={store}
                style={{
                  left: `${layout.panels[store][0]}%`,
                  top: `${layout.panels[store][1]}%`,
                  width: layout.panel.w,
                  height: layout.panel.h,
                  x: "-50%",
                  y: "-50%",
                  opacity: panelFade,
                  scale: panelScale,
                  filter: panelBlur,
                }}
                className="absolute rounded-2xl border border-glass/10 bg-glass/[0.04] p-2.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur"
              >
                <div className="flex items-center gap-2 px-1 text-[13px] font-semibold text-night/80">
                  <ChannelLogo channel={store as Channel} className="size-4.5" />
                  {storeName[store]} orders
                  <span className="ml-auto rounded-full bg-glass/[0.08] px-2 py-0.5 text-[11px] font-medium text-night/60">2 new</span>
                </div>
              </motion.div>
            ))}

            {/* The Stoklix screen the orders land in. */}
            <motion.div
              style={{ width: layout.screenW, opacity: screenFade, scale: screenScale, x: "-50%", y: "-50%" }}
              className="portal-look absolute top-1/2 left-1/2 overflow-hidden rounded-[1rem] border border-glass/12 bg-white text-[#121c4a] shadow-[0_50px_120px_-40px_rgb(0_0_0/0.95),0_0_80px_-30px_rgb(255_106_19/0.45)]"
            >
              <div className="flex items-center gap-3 border-b border-[#e4e6ec] bg-[#f7f8fa] px-3.5 py-2 text-[12.5px] text-[#5b6178]">
                <span className="flex gap-1.5">
                  <span className="size-2 rounded-full bg-[#ff5f57]" />
                  <span className="size-2 rounded-full bg-[#febc2e]" />
                  <span className="size-2 rounded-full bg-[#28c840]" />
                </span>
                <span className="mx-auto font-medium">Stoklix · Orders</span>
                <span className="flex items-center gap-1.5 rounded-full bg-[#e3f6e8] px-2 py-0.5 text-[11px] font-semibold text-[#15803d]">
                  <span className="size-1.5 rounded-full bg-[#15803d] motion-safe:animate-pulse" /> Live
                </span>
              </div>
              <ul className="px-2 py-1.5 sm:px-3">
                {orders.map((o, i) => (
                  <Row key={i} p={p} i={i} height={layout.rowH} {...o} />
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-[#e4e6ec] bg-[#f7f8fa] px-3.5 py-2.5 text-[12.5px] sm:text-[13px]">
                <span className="text-[#5b6178]">
                  <span className="font-semibold text-[#121c4a] tabular-nums">{sold}</span> orders today
                </span>
                <span className="text-[#5b6178]">
                  Stock everywhere{" "}
                  <motion.span
                    key={sold}
                    initial={{ color: sold ? "#ff6a13" : "#121c4a" }}
                    animate={{ color: "#121c4a" }}
                    transition={{ duration: 0.8 }}
                    className="font-semibold tabular-nums"
                  >
                    {(STOCK_BEFORE - sold).toLocaleString("en-US")}
                  </motion.span>
                </span>
              </div>
            </motion.div>

            {orders.map((o, i) => (
              <FlyingOrder key={`${layout.name}${i}`} p={p} i={i} layout={layout} {...o} />
            ))}
          </div>
        </div>

        {/* How far through the scene the visitor is. */}
        {!still && (
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-glass/[0.04]">
            <motion.div style={{ scaleX: bar }} className="h-full origin-left bg-beam/70" />
          </div>
        )}
      </div>
    </section>
  );
}

/** An order on its way from its store to the Stoklix screen. */
function FlyingOrder({ p, i, layout, store, product, price }: { p: MotionValue<number>; i: number; layout: Layout; store: Store; product: string; price: number }) {
  const deck = i < 3 ? 0 : 1;
  const [cx, cy] = layout.panels[store];
  const [dx, dy, s0] = layout.cards[deck];
  // It lands about where its row is in the screen, so the row seems to take its place.
  const endDy = (i - (orders.length - 1) / 2) * layout.rowH;
  const t = (v: number) => inOut(clamp((v - leaves(i)) / (lands(i) - leaves(i))));

  const left = useTransform(p, (v) => {
    const k = t(v);
    return `calc(${cx + (50 - cx) * k}% + ${dx * (1 - k)}px)`;
  });
  const top = useTransform(p, (v) => {
    const k = t(v);
    return `calc(${cy + (50 - cy) * k}% + ${dy * (1 - k) + endDy * k}px)`;
  });
  const scale = useTransform(p, (v) => {
    const k = t(v);
    return s0 + (0.9 - s0) * k;
  });
  const rotate = useTransform(p, (v) => Math.sin(Math.PI * t(v)) * (i % 2 ? 5 : -5));
  const opacity = useTransform(p, [lands(i) - 0.025, lands(i) + 0.005], [1, 0]);
  const shadow = useTransform(p, (v) => {
    const k = Math.sin(Math.PI * t(v));
    return `0 ${18 + 22 * k}px ${40 + 30 * k}px -16px rgb(0 0 0 / ${0.55 + 0.25 * k}), 0 0 ${40 * k}px -8px rgb(255 106 19 / ${0.5 * k})`;
  });

  return (
    <motion.div
      style={{ left, top, scale, rotate, opacity, boxShadow: shadow, x: "-50%", y: "-50%", zIndex: 20 - i }}
      className="portal-look absolute flex w-[13.5rem] items-center gap-2.5 rounded-xl border border-[#e4e6ec] bg-white px-3 py-2.5 text-[#121c4a] will-change-transform "
    >
      <ChannelLogo channel={store as Channel} className="size-7" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold">{product}</span>
        <span className="block text-[12px] text-[#5b6178]">1 item · {aed(price)}</span>
      </span>
      <span className="size-2 shrink-0 rounded-full bg-beam" />
    </motion.div>
  );
}

/** An order's row in the Stoklix screen, which shows once the order has landed. */
function Row({ p, i, height, store, product, price }: { p: MotionValue<number>; i: number; height: number; store: Store; product: string; price: number }) {
  const opacity = useTransform(p, [lands(i) - 0.03, lands(i) + 0.01], [0, 1]);
  const y = useTransform(p, [lands(i) - 0.03, lands(i) + 0.01], [10, 0]);
  const flash = useTransform(p, [lands(i), lands(i) + 0.06], ["rgb(255 106 19 / 0.10)", "rgb(255 106 19 / 0)"]);
  return (
    <motion.li
      style={{ opacity, y, backgroundColor: flash, height }}
      className="flex items-center gap-2.5 rounded-lg px-1.5 text-[12.5px] sm:gap-3 sm:px-2 sm:text-[13px]"
    >
      <ChannelLogo channel={store as Channel} className="size-5.5" />
      <span className="min-w-0 flex-1 truncate font-medium">{product}</span>
      <span className="text-[#5b6178] tabular-nums">{aed(price)}</span>
      <span className="rounded-full bg-[#e3f6e8] px-1.5 py-0.5 text-[11px] font-semibold text-[#15803d] tabular-nums">−1 stock</span>
    </motion.li>
  );
}
