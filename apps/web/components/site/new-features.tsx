"use client";

import { Check, CheckCheck, MessageCircle, Package, Sparkles, Truck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { usage } from "@/lib/plans";
import { cn } from "@/lib/utils";

const ease = [0.16, 1, 0.3, 1] as const;

/** Says that a feature is planned and not in the portal yet. */
export const SoonTag = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border border-beam/40 bg-beam/10 px-2.5 py-0.5 text-[12px] font-semibold tracking-wide text-[#ffa66b] uppercase",
      className,
    )}
  >
    Coming soon
  </span>
);

/** Shows its children one after another once in view: `step` seconds apart, after `wait`. */
function Appear({
  i,
  step = 0.9,
  wait = 0.3,
  as,
  children,
  className,
}: {
  i: number;
  step?: number;
  wait?: number;
  as?: "li";
  children: ReactNode;
  className?: string;
}) {
  const still = useReducedMotion();
  const Tag = as === "li" ? motion.li : motion.div;
  return (
    <Tag
      className={className}
      initial={still ? false : { opacity: 0, y: 14, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={{ duration: 0.5, ease, delay: wait + i * step }}
    >
      {children}
    </Tag>
  );
}

type Bubble = { from: "shop" | "buyer"; text: string; time: string; buttons?: string[] };

const chat: Bubble[] = [
  { from: "shop", text: "Hi Sara, we got your order #1042: Chef Knife 20 cm × 1, AED 195, paid on delivery.", time: "10:02" },
  { from: "shop", text: "Please confirm it so we can ship it today.", time: "10:02", buttons: ["Confirm order", "Cancel"] },
  { from: "buyer", text: "Confirm order", time: "10:04" },
  { from: "shop", text: "It's on the way. Follow it here: nova.home/track/1042", time: "15:30" },
  { from: "shop", text: "Arriving today. Please keep AED 195 ready.", time: "Next day, 09:10" },
  { from: "shop", text: "Delivered. How was it? Tap to leave a review.", time: "Next day, 13:45" },
];

/** A phone with the messages one customer gets for one order, arriving one by one. */
export function PhoneChat() {
  return (
    <figure className="mx-auto w-full max-w-[22rem]">
      <div className="rounded-[2.6rem] border border-glass/12 bg-glass/[0.04] p-2 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.9),0_0_80px_-30px_rgb(37_211_102/0.35)]">
        <div className="overflow-hidden rounded-[2.1rem] bg-[#0b1014]">
          <div className="flex items-center gap-3 border-b border-glass/[0.06] bg-[#111a20] px-4 pt-7 pb-3">
            <span className="grid size-9 place-items-center rounded-full bg-beam text-sm font-bold text-[#06070b]">N</span>
            <span className="mr-auto">
              <span className="block text-[15px] font-semibold">Nova Home</span>
              <span className="block text-[12px] text-night/50">Business account</span>
            </span>
            <MessageCircle aria-hidden className="size-5 text-[#25d366]" />
          </div>
          <div className="flex min-h-[29rem] flex-col gap-2 px-3 py-4 text-[14px] leading-snug">
            {chat.map((b, i) => (
              <Appear key={i} i={i} className={cn("max-w-[85%]", b.from === "buyer" && "self-end")}>
                <div
                  className={cn(
                    "rounded-2xl px-3 py-2",
                    b.from === "shop" ? "rounded-tl-md bg-[#1c262d]" : "rounded-tr-md bg-[#0f5c45]",
                  )}
                >
                  {b.text}
                  <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-night/45">
                    {b.time}
                    {b.from === "buyer" && <CheckCheck aria-hidden className="size-3.5 text-[#53bdeb]" />}
                  </span>
                </div>
                {b.buttons && (
                  <div className="mt-1 grid grid-cols-2 gap-1">
                    {b.buttons.map((t) => (
                      <span key={t} className="rounded-xl bg-[#1c262d] py-2 text-center text-[13px] font-semibold text-[#53bdeb]">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </Appear>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[14px] text-night/50">Sample messages for one order</figcaption>
    </figure>
  );
}

/** What the sample shop's stock table shows, as the assistant would put it. */
const answer = [
  { tag: "Out", text: "Insulated Bottle is sold out on your website. The warehouse has 463, so send 40." },
  { tag: "Low", text: "Chef Knife is down to 12 on Noon and 12 on your website." },
  { tag: "Low", text: "LED Desk Lamp has 9 left on Noon and 9 on your website." },
];

/** The assistant answering one question about the sample shop. */
export function AiChat() {
  return (
    <figure className="w-full">
      <div className="rounded-[1.6rem] border border-glass/10 bg-glass/[0.03] p-2 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.9),0_0_80px_-30px_rgb(91_104_255/0.45)]">
        <div className="rounded-[1.2rem] bg-[#090b12] p-4 sm:p-6">
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            <Sparkles aria-hidden className="size-4 text-[#9db0ff]" /> Stoklix assistant
          </div>
          <Appear i={0} wait={0.2} className="mt-5 ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-md bg-glass/[0.08] px-4 py-2.5">
            What needs my attention this week?
          </Appear>
          <Appear i={1} step={0.8} className="mt-5 text-night/80">
            Three things, from your stock this morning:
          </Appear>
          <ol className="mt-3 space-y-2">
            {answer.map(({ tag, text }, i) => (
              <Appear
                key={text}
                as="li"
                i={i + 2}
                step={0.6}
                className="flex gap-3 rounded-xl border border-glass/[0.06] bg-glass/[0.02] p-3 text-[15px]"
              >
                  <span
                    className={cn(
                      "h-fit shrink-0 rounded-md px-2 py-0.5 text-[12px] font-semibold",
                      tag === "Out" ? "bg-out-soft text-destructive" : "bg-low-soft text-low-text",
                    )}
                  >
                    {tag}
                  </span>
                  {text}
              </Appear>
            ))}
          </ol>
          <Appear i={6} step={0.6} className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
            <span className="text-night/55">Suggested:</span>
            <span className="rounded-full border border-glass/15 px-3 py-1.5 font-semibold">Move 40 bottles to the website</span>
            <span className="text-night/45">You decide</span>
          </Appear>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[14px] text-night/50">A sample answer, from the sample shop on this page</figcaption>
    </figure>
  );
}

const steps = [
  { icon: Check, title: "Confirmed", text: "Sara tapped Confirm on WhatsApp", time: "10:04", message: true },
  { icon: Package, title: "Packed", text: "Packing list printed, 1 item", time: "13:20" },
  { icon: Truck, title: "Shipped", text: "Booked with your courier, tracking number added", time: "15:30", message: true },
  { icon: CheckCheck, title: "Delivered", text: "AED 195 collected at the door", time: "Next day, 13:45", message: true },
];

/** One order going from confirmed to delivered, step by step. */
export function DispatchFlow() {
  const still = useReducedMotion();
  return (
    <figure className="w-full">
      <div className="rounded-[1.6rem] border border-glass/10 bg-glass/[0.03] p-2 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.9),0_0_80px_-30px_rgb(255_106_19/0.35)]">
        <div className="rounded-[1.2rem] bg-[#090b12] p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-glass/[0.06] pb-4">
            <span>
              <span className="block font-semibold">Order #1042 · Sara M., Dubai</span>
              <span className="block text-[14px] text-night/55">Chef Knife 20 cm × 1 · from your website</span>
            </span>
            <span className="rounded-md bg-glass/[0.06] px-2 py-0.5 text-[13px] font-semibold">Cash on delivery · AED 195</span>
          </div>
          <ol className="relative mt-5 space-y-5">
            {/* The line filling down through the steps. */}
            <span aria-hidden className="absolute top-4 bottom-4 left-[1.1rem] w-px bg-glass/10">
              <motion.span
                className="block h-full origin-top bg-gradient-to-b from-beam to-leaf"
                initial={still ? false : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, margin: "0px 0px -15% 0px" }}
                transition={{ duration: steps.length * 0.8, ease: "easeInOut", delay: 0.4 }}
              />
            </span>
            {steps.map(({ icon: Icon, title, text, time, message }, i) => (
              <Appear key={title} as="li" i={i} step={0.8} wait={0.4} className="relative flex items-start gap-4">
                  <span className="relative grid size-9 shrink-0 place-items-center rounded-full border border-glass/15 bg-[#12141f]">
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <span className="mr-auto pt-0.5">
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-[14px] text-night/60">{text}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5 text-[13px] text-night/50">
                    {time}
                    {message && (
                      <span className="flex items-center gap-1 text-[12px] text-[#25d366]">
                        <MessageCircle aria-hidden className="size-3.5" /> Sent
                      </span>
                    )}
                  </span>
              </Appear>
            ))}
          </ol>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[14px] text-night/50">A sample order</figcaption>
    </figure>
  );
}

/** What is charged by use on top of a plan. */
export function UsageCosts() {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <h3 className="font-display text-2xl">Charged by use</h3>
        <SoonTag />
      </div>
      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {usage.map(({ title, price, text }) => (
          <li key={title} className="rounded-2xl border border-glass/[0.07] bg-glass/[0.02] p-6 text-left">
            <p className="text-[15px] text-night/60">{title}</p>
            <p className="mt-1 font-display text-2xl">{price}</p>
            <p className="mt-3 text-[15px] text-night/70">{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
