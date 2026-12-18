"use client";

import { useEffect, useRef, useState } from "react";
import { ChannelLogo } from "@/components/channel";
import { LogoMark } from "@/components/logo";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How far the stores sit from Stoklix, in percent of the square. */
const ORBIT = 37;
const around = (turn: number) => ({
  x: +(50 + ORBIT * Math.cos(((turn * 60 - 90) * Math.PI) / 180)).toFixed(2),
  y: +(50 + ORBIT * Math.sin(((turn * 60 - 90) * Math.PI) / 180)).toFixed(2),
});

/**
 * The stores around Stoklix, evenly on one orbit, and what Stoklix really reads from each. Only stores whose orders
 * come in by themselves send orders along their line; the others' lines are dotted.
 */
const stores: { channel: Channel; name: string; x: number; y: number; reads: string; orders: boolean }[] = [
  { channel: "shopify", name: "Shopify", ...around(0), reads: "Orders every ten minutes, products when you import", orders: true },
  { channel: "wordpress", name: "WordPress", ...around(1), reads: "Orders every ten minutes, products when you import", orders: true },
  { channel: "website", name: "Your website", ...around(2), reads: "Orders every ten minutes, products when you import", orders: true },
  { channel: "noon", name: "Noon", ...around(3), reads: "Prices and stock by SKU, when you ask", orders: false },
  { channel: "warehouse", name: "Your warehouse", ...around(4), reads: "Stock you count and move yourself", orders: false },
  { channel: "amazon", name: "Amazon", ...around(5), reads: "Orders every ten minutes", orders: true },
];
/** The order in which the first orders arrive. */
const flow = ["amazon", "shopify", "website", "amazon", "wordpress", "shopify", "amazon", "website"];
const TRAVEL = 1.3;

/** The stores Stoklix reads from, joined to it by lines that orders travel along. */
export function Hub() {
  const root = useRef<HTMLDivElement>(null);
  const dots = useRef<Record<string, SVGAnimateMotionElement | null>>({});
  const [drawn, setDrawn] = useState(false);
  const [counted, setCounted] = useState(0);
  const [beat, setBeat] = useState(0);
  const [open, setOpen] = useState<Channel>();
  const calm = useRef(false);

  // Sends one order along a store's line, and counts it when it reaches Stoklix.
  const send = (channel: string) => {
    if (calm.current) return;
    dots.current[channel]?.beginElement();
    window.setTimeout(() => {
      setCounted((n) => n + 1);
      setBeat((n) => n + 1);
    }, TRAVEL * 1000);
  };

  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const element = root.current;
    if (!element) return;
    if (calm.current) {
      setDrawn(true);
      return;
    }
    const timers: number[] = [];
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        setDrawn(true);
        // A short burst of orders once the lines are drawn, then quiet: hovering a store sends more.
        flow.forEach((channel, i) => timers.push(window.setTimeout(() => send(channel), 1100 + i * 900)));
      },
      { threshold: 0.5 },
    );
    seen.observe(element);
    return () => {
      seen.disconnect();
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div ref={root} className="relative isolate mx-auto aspect-square w-full max-w-[32rem]">
      {/* The light of the core, and two orbits: the stores' and a slower one turning outside it. */}
      <div aria-hidden className="absolute inset-[22%] -z-10 rounded-full bg-beam/25 blur-[60px]" />
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 -z-10 size-full overflow-visible">
        <circle cx="50" cy="50" r={ORBIT} fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="0.25" />
        <circle cx="50" cy="50" r="22" fill="none" stroke="rgb(255 255 255 / 0.05)" strokeWidth="0.25" />
        <g className="origin-center motion-safe:animate-[spin_80s_linear_infinite]">
          <circle cx="50" cy="50" r="48" fill="none" stroke="rgb(255 255 255 / 0.09)" strokeWidth="0.25" strokeDasharray="0.6 2.2" />
          <circle cx="50" cy="2" r="0.7" fill="#ff8a3d" />
        </g>
      </svg>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <filter id="hubGlow" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="0.9" />
          </filter>
          {stores.map(({ channel, x, y }) => (
            <linearGradient key={channel} id={`${channel}Line`} gradientUnits="userSpaceOnUse" x1={x} y1={y} x2="50" y2="50">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.08" />
              <stop offset="1" stopColor="#ff6a13" stopOpacity="0.9" />
            </linearGradient>
          ))}
        </defs>
        {stores.map(({ channel, x, y, orders }, i) => (
          <g key={channel}>
            {/* Drawn from the store towards Stoklix, the way the data goes. */}
            <path
              d={`M${x} ${y}L50 50`}
              pathLength={1}
              fill="none"
              stroke={orders ? `url(#${channel}Line)` : "rgb(255 255 255 / 0.22)"}
              strokeWidth={open === channel ? 0.7 : 0.35}
              strokeLinecap="round"
              strokeDasharray={orders ? "1 1" : "0.012 0.025"}
              strokeDashoffset={drawn || !orders ? 0 : 1}
              opacity={drawn ? 1 : 0}
              style={{
                transition: `stroke-dashoffset 1s ease-out ${i * 0.1}s, opacity 0.5s ${i * 0.1}s, stroke-width 0.2s`,
              }}
            />
            {orders && (
              <g opacity={0}>
                <circle r={2.2} fill="#ff6a13" filter="url(#hubGlow)" />
                <circle r={0.9} fill="#fff4ec" />
                <animateMotion
                  id={`${channel}Dot`}
                  ref={(el) => {
                    dots.current[channel] = el as SVGAnimateMotionElement | null;
                  }}
                  begin="indefinite"
                  dur={`${TRAVEL}s`}
                  path={`M${x} ${y}L50 50`}
                  calcMode="spline"
                  keyTimes="0;1"
                  keySplines="0.5 0 0.3 1"
                />
                <animate
                  attributeName="opacity"
                  begin={`${channel}Dot.begin`}
                  dur={`${TRAVEL}s`}
                  values="0;1;1;0"
                  keyTimes="0;0.1;0.8;1"
                />
              </g>
            )}
          </g>
        ))}
      </svg>
      <ul aria-label="Stores Stoklix connects to">
        {stores.map(({ channel, name, x, y, reads, orders }, i) => (
          <li
            key={channel}
            style={{ left: `${x}%`, top: `${y}%` }}
            className={cn("absolute -translate-1/2", open === channel && "z-30")}
          >
            <button
              type="button"
              aria-label={`${name}: ${reads}`}
              aria-expanded={open === channel}
              onMouseEnter={() => {
                setOpen(channel);
                if (orders) send(channel);
              }}
              onMouseLeave={() => setOpen(undefined)}
              onFocus={() => setOpen(channel)}
              onBlur={() => setOpen(undefined)}
              onClick={() => {
                setOpen(channel);
                if (orders) send(channel);
              }}
              style={{ transitionDelay: drawn ? `${i * 70}ms` : undefined }}
              className={cn(
                "grid size-14 place-items-center rounded-2xl border border-glass/10 bg-[#11131c]/90 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_12px_30px_-12px_rgb(0_0_0/0.8)] backdrop-blur transition duration-300 sm:size-16",
                "hover:-translate-y-1 hover:border-beam/50 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_0_30px_-4px_rgb(255_106_19/0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                open === channel && "border-beam/50 shadow-[0_0_30px_-4px_rgb(255_106_19/0.55)]",
                drawn ? "scale-100 opacity-100" : "scale-75 opacity-0",
              )}
            >
              <ChannelLogo channel={channel} className="size-8 sm:size-9" />
            </button>
            {open === channel && (
              <span
                aria-hidden
                className={cn(
                  "absolute z-20 w-48 rounded-xl border border-glass/10 bg-[#12141f]/95 px-3.5 py-2.5 text-[13px] leading-snug text-night/75 shadow-[0_20px_40px_-12px_rgb(0_0_0/0.9)] backdrop-blur-xl",
                  "animate-in fade-in zoom-in-95 animation-duration-200 motion-reduce:animate-none",
                  y > 50 ? "bottom-full mb-3" : "top-full mt-3",
                  x < 35 ? "left-0" : x > 65 ? "right-0" : "left-1/2 -translate-x-1/2",
                )}
              >
                <span className="mb-0.5 block font-semibold text-night">{name}</span>
                {reads}
              </span>
            )}
          </li>
        ))}
      </ul>
      {/* Stoklix in the middle: a turning light around its edge, and a ripple for every order that arrives. */}
      <div className="absolute top-1/2 left-1/2 -translate-1/2">
        {beat > 0 && (
          <span
            key={beat}
            aria-hidden
            className="absolute inset-0 rounded-[1.75rem] border border-beam/70 motion-safe:animate-[ripple_0.9s_ease-out_both]"
          />
        )}
        <div className="relative size-20 overflow-hidden rounded-[1.75rem] p-px sm:size-28">
          <span
            aria-hidden
            className="absolute -inset-1/2 bg-[conic-gradient(from_0deg,transparent_0deg,#ff6a13_60deg,transparent_120deg,transparent_360deg)] motion-safe:animate-[spin_4s_linear_infinite]"
          />
          <div className="relative grid size-full place-items-center rounded-[calc(1.75rem-1px)] bg-[radial-gradient(circle_at_50%_30%,#1a1d2a,#0b0d15)] shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]">
            <LogoMark className="size-10 text-night sm:size-14" />
          </div>
        </div>
      </div>
      <p
        aria-hidden
        className={cn(
          "absolute top-[69%] left-1/2 sm:top-[65%] -translate-x-1/2 rounded-full border border-glass/10 bg-[#11131c]/90 px-3 py-1 text-[13px] font-medium whitespace-nowrap text-night/70 backdrop-blur transition-opacity duration-300",
          counted ? "opacity-100" : "opacity-0",
        )}
      >
        <span key={counted} className="inline-block font-semibold text-[#ff9a5c] animate-in fade-in slide-in-from-top-2 animation-duration-300 motion-reduce:animate-none">
          {counted}
        </span>{" "}
        {counted === 1 ? "order" : "orders"} counted
      </p>
    </div>
  );
}
