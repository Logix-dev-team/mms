"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ChannelLogo } from "@/components/channel";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { type Page, LivePortal, pageTitles } from "./live-portal";
import { MainButton, SecondButton, buttonRow } from "./parts";

const ease = [0.16, 1, 0.3, 1] as const;

const stores: { channel: Channel; name: string; inLine: string }[] = [
  { channel: "amazon", name: "Amazon", inLine: "Amazon" },
  { channel: "noon", name: "Noon", inLine: "Noon" },
  { channel: "shopify", name: "Shopify", inLine: "Shopify" },
  { channel: "wordpress", name: "WordPress", inLine: "WordPress" },
  { channel: "website", name: "My website", inLine: "your website" },
];
const count = ["", "one", "two", "three", "four", "five"];

/** Only what is true today. */
const trust = ["Free 15-minute demo", "From AED 99 a month", "Only reads your stores", "WhatsApp support", "Made in Dubai"];

/** What the hero does by itself until someone taps a store: which store, on or off, and how long to hold. */
const script: [Channel, boolean, number][] = [
  ["amazon", true, 500],
  ["noon", true, 500],
  ["shopify", true, 3400],
  ["website", true, 3000],
  ["shopify", false, 2600],
  ["shopify", true, 400],
  ["website", false, 3400],
];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const enter = { opacity: 0, y: "0.45em", filter: "blur(10px)" };
const shown = { opacity: 1, y: 0, filter: "blur(0px)" };
const leave = { opacity: 0, y: "-0.35em", filter: "blur(8px)", transition: { duration: 0.2 } };

/** The words of the hero, which follow the stores the visitor says they sell on. */
export function HeroTop() {
  const still = useReducedMotion();
  const [picked, setPicked] = useState<Channel[]>([]);
  const [auto, setAuto] = useState(true);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [clicks, setClicks] = useState(0);
  const box = useRef<HTMLFieldSetElement>(null);
  const chips = useRef<Partial<Record<Channel, HTMLButtonElement | null>>>({});
  const now = useRef<Channel[]>([]);
  now.current = picked;
  const inView = useInView(box, { amount: 0.6 });

  // A pointer shows what the chips do, by picking a few stores, until someone picks their own.
  useEffect(() => {
    if (!auto) return;
    if (still) {
      setPicked(["amazon", "noon", "shopify"]);
      return;
    }
    if (!inView) return;
    let stop = false;
    (async () => {
      await wait(600);
      for (;;) {
        for (const [channel, on, hold] of script) {
          if (stop) return;
          if (now.current.includes(channel) === on) continue;
          const chip = chips.current[channel];
          const root = box.current;
          if (!chip || !root) return;
          const a = chip.getBoundingClientRect();
          const b = root.getBoundingClientRect();
          setCursor({ x: a.left - b.left + a.width * 0.62, y: a.top - b.top + a.height * 0.62 });
          await wait(650);
          if (stop) return;
          setClicks((n) => n + 1);
          setPicked((p) => (on ? [...p, channel] : p.filter((x) => x !== channel)));
          await wait(hold);
        }
      }
    })();
    return () => {
      stop = true;
    };
  }, [auto, still, inView]);

  const names = stores.filter((s) => picked.includes(s.channel)).map((s) => s.inLine);
  const toggle = (c: Channel) => {
    setAuto(false);
    setCursor(null);
    setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  };

  return (
    <div className="text-center">
      <fieldset ref={box} className="relative mx-auto flex max-w-full flex-wrap items-center justify-center gap-2">
        <legend className="sr-only">Where do you sell?</legend>
        <span aria-hidden className="mr-1 text-[14px] text-night/55 min-[400px]:text-[15px]">
          I sell on
        </span>
        {stores.map(({ channel, name }) => {
          const on = picked.includes(channel);
          return (
            <motion.button
              key={channel}
              ref={(el) => {
                chips.current[channel] = el;
              }}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(channel)}
              whileTap={{ scale: 0.94 }}
              className={cn(
                "relative flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-semibold min-[400px]:h-9 min-[400px]:gap-2 min-[400px]:px-3 min-[400px]:text-[14px] transition-colors duration-300",
                on
                  ? "border-[#ff8a3d]/45 bg-[#ff6a13]/[0.1] text-night shadow-[0_0_24px_-6px_rgb(255_106_19/0.55)]"
                  : "border-glass/[0.08] text-night/45 hover:border-glass/20 hover:text-night/75",
              )}
            >
              <motion.span
                animate={on && !still ? { scale: [1, 1.35, 1], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.45, ease }}
                className="grid"
              >
                <ChannelLogo channel={channel} className={cn("size-4.5 transition duration-300", !on && "opacity-40 grayscale")} />
              </motion.span>
              {name}
              <Check aria-hidden className={cn("size-3.5 text-[#ff8a3d] transition-all duration-300", on ? "w-3.5 opacity-100" : "w-0 opacity-0")} />
            </motion.button>
          );
        })}
        {/* The pointer that shows the chips can be tapped. */}
        <AnimatePresence>
          {auto && cursor && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 z-10"
              initial={{ opacity: 0, x: cursor.x + 30, y: cursor.y + 40 }}
              animate={{ opacity: 1, x: cursor.x, y: cursor.y }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 140, damping: 20 }}
            >
              <motion.svg
                key={clicks}
                viewBox="0 0 24 24"
                className="size-6 drop-shadow-[0_4px_10px_rgb(0_0_0/0.6)]"
                initial={{ scale: 1 }}
                animate={{ scale: [1, 0.8, 1] }}
                transition={{ duration: 0.3 }}
              >
                <path d="M4 2.5 19 11l-6.6 1.6L9.5 19z" fill="#f4f5fa" stroke="#06070b" strokeWidth="1.4" strokeLinejoin="round" />
              </motion.svg>
              <motion.span
                key={`ring${clicks}`}
                className="absolute -top-2.5 -left-2.5 size-5 rounded-full border-2 border-[#ff8a3d]"
                initial={{ scale: 0.3, opacity: clicks ? 1 : 0 }}
                animate={{ scale: 1.8, opacity: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </fieldset>

      <h1 className="mx-auto mt-8 max-w-5xl min-h-[6.4em] font-display sm:min-h-[3.2em] text-[clamp(1.95rem,5vw+1rem,4.1rem)] leading-[1.06] tracking-[-0.04em] text-glass">
        <span className="sr-only">Know what&apos;s left everywhere you sell, in one screen.</span>
        <span aria-hidden>
          Know what&apos;s left{" "}
          <AnimatePresence mode="popLayout" initial={false}>
            {names.length ? (
              <motion.span key="on" layout className="inline" initial={enter} animate={shown} exit={leave}>
                on{" "}
              </motion.span>
            ) : (
              <motion.span key="all" className="inline-block" initial={enter} animate={shown} exit={leave}>
                everywhere you sell.
              </motion.span>
            )}
            {names.map((n, i) => (
              <motion.span
                key={n}
                layout
                className="inline-block text-[#ff8a3d]"
                initial={enter}
                animate={shown}
                exit={leave}
                transition={{ duration: 0.5, ease }}
              >
                {n}
                <span className="text-glass">{i === names.length - 1 ? "." : i === names.length - 2 ? "\u00a0and" : ","}</span>
                {i < names.length - 1 && "\u00a0"}
              </motion.span>
            ))}
          </AnimatePresence>
          <span className="block text-night/45">
            {names.length > 1 ? (
              <>
                Without opening{" "}
                <span className="relative inline-flex overflow-hidden align-bottom">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={names.length}
                      className="inline-block"
                      initial={{ y: "100%", opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: "-100%", opacity: 0 }}
                      transition={{ duration: 0.45, ease }}
                    >
                      {count[names.length]}
                    </motion.span>
                  </AnimatePresence>
                </span>{" "}
                apps.
              </>
            ) : (
              "In one screen."
            )}
          </span>
        </span>
      </h1>
      <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-night/65 sm:text-xl">
        One screen for your stock, orders and profit, wherever you sell. Built in Dubai for marketplace sellers.
      </p>
      <div className={cn(buttonRow, "mt-9")}>
        <MainButton className="w-full sm:w-auto">Book a free demo</MainButton>
        <SecondButton href="/how-it-works" className="w-full sm:w-auto">
          See how it works
        </SecondButton>
      </div>
      <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-[14px] text-night/55">
        {trust.map((t) => (
          <li key={t} className="flex items-center gap-1.5">
            <Check aria-hidden className="size-4 text-leaf" strokeWidth={2.5} /> {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

const tabs: { page: Page; tab: string }[] = [
  { page: "markets", tab: "Marketplaces" },
  { page: "stock", tab: "Stock" },
  { page: "orders", tab: "Orders" },
  { page: "products", tab: "Products" },
  { page: "sales", tab: "Profit" },
  { page: "reports", tab: "Reports" },
];
const EACH_MS = 7000;

/**
 * A working copy of the portal, a page at a time. It moves to the next page by itself until the visitor does
 * anything in it, and orders keep coming in while it is on screen.
 */
export function ProductTour() {
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const seen = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.3 });
    seen.observe(element);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (still || held || !onScreen) return;
    const next = window.setTimeout(() => setAt((a) => (a + 1) % tabs.length), EACH_MS);
    return () => clearTimeout(next);
  }, [at, held, onScreen, still]);

  const page = tabs[at].page;
  return (
    <div ref={root} className="text-left">
      {/* On a phone the six tabs sit in two rows of three, so every one is in view; wider, they are one row. */}
      <div
        role="tablist"
        aria-label="Pages of the portal"
        className="mx-auto mb-5 grid w-full max-w-md grid-cols-3 gap-1 rounded-[1.4rem] border border-glass/10 bg-glass/[0.03] p-1 sm:flex sm:w-fit sm:max-w-none sm:rounded-full"
      >
        {tabs.map(({ page: p, tab }, i) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={i === at}
            onClick={() => {
              setHeld(true);
              setAt(i);
            }}
            className={cn(
              "relative min-w-0 shrink-0 overflow-hidden rounded-full px-1 py-2 text-[12px] font-semibold whitespace-nowrap transition-colors min-[360px]:px-2 min-[360px]:text-[13px] min-[400px]:text-[14px] sm:px-5",
              i === at ? "text-[#06070b]" : "text-night/60 hover:text-night",
            )}
          >
            {i === at && (
              <motion.span layoutId="tourTab" className="absolute inset-0 rounded-full bg-[#f4f5fa]" transition={{ duration: 0.4, ease }} />
            )}
            <span className="relative">{tab}</span>
            {/* How long until the next page, while it moves by itself. */}
            {i === at && !held && !still && onScreen && (
              <motion.span
                key={`bar${at}`}
                className="absolute inset-x-3 bottom-1 h-0.5 origin-left rounded-full bg-beam"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: EACH_MS / 1000, ease: "linear" }}
              />
            )}
          </button>
        ))}
      </div>

      <div className="relative rounded-[1.1rem] border border-glass/12 bg-glass/[0.04] p-1.5 shadow-[0_50px_120px_-40px_rgb(0_0_0/0.95),0_0_100px_-40px_rgb(255_106_19/0.35)] sm:rounded-[1.4rem] sm:p-2">
        <div className="overflow-hidden rounded-[0.8rem] bg-white sm:rounded-[1rem]">
          <div className="flex items-center gap-3 border-b border-[#e4e6ec] bg-[#f7f8fa] px-4 py-2.5 text-[13px] text-[#5b6178]">
            <span aria-hidden className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-[#ff5f57]" />
              <span className="size-2.5 rounded-full bg-[#febc2e]" />
              <span className="size-2.5 rounded-full bg-[#28c840]" />
            </span>
            <span className="mx-auto font-medium">Stoklix · {pageTitles[page]}</span>
            <span className="flex items-center gap-1.5 rounded-full bg-[#e3f6e8] px-2 py-0.5 text-[12px] font-semibold text-[#15803d]">
              <span aria-hidden className="size-1.5 rounded-full bg-[#15803d] motion-safe:animate-pulse" /> Live
            </span>
          </div>
          <div className="h-[34rem] sm:h-[42rem]">
            <LivePortal
              page={page}
              onPage={(p) => setAt(tabs.findIndex((t) => t.page === p))}
              running={onScreen}
              onTouch={() => setHeld(true)}
              auto={!held && onScreen}
            />
          </div>
        </div>
      </div>
      <p className="relative z-10 mt-5 text-center text-[14px] text-night/60">
        <span className="font-semibold text-night">Try it:</span> search for a product, tap{" "}
        <span className="font-semibold text-night">8 to restock</span>, or move over a chart. New orders come in every few
        seconds.
      </p>
      <p className="relative z-10 mt-1.5 text-center text-[13px] text-night/40">A working copy of the Stoklix portal, filled with a sample shop.</p>
    </div>
  );
}
