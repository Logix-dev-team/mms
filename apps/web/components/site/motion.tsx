"use client";

import { type MotionValue, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Fragment, type ReactNode, useRef } from "react";

const ease = [0.16, 1, 0.3, 1] as const;

/** Rises into place out of a soft blur the first time it scrolls into view. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={still ? false : { opacity: 0, y: 28, filter: "blur(10px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A heading whose words come in one after another. */
export function Words({
  text,
  className,
  wordClassName,
  delay = 0,
}: {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
}) {
  const still = useReducedMotion();
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((word, i) => (
          <motion.span
            key={i}
            className={`inline-block whitespace-pre ${wordClassName ?? ""}`}
            initial={still ? false : { opacity: 0, y: "0.4em", filter: "blur(12px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease, delay: delay + i * 0.07 }}
          >
            {word + " "}
          </motion.span>
        ))}
      </span>
    </span>
  );
}

/** A panel with a soft orange light that follows the pointer across it. */
export function Spotlight({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
        e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
      }}
      className={`group/spot relative isolate border border-glass/[0.07] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] ${className ?? ""}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{ background: "radial-gradient(420px circle at var(--x) var(--y), rgb(255 106 19 / 0.10), transparent 70%)" }}
      />
      {children}
    </div>
  );
}

const settle = (v: number) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3;

/**
 * How far an element has scrolled through a stretch of the screen, from 0 to 1. It goes through a function so that
 * motion keeps it in JavaScript: handed to the browser's scroll timeline it would follow the whole page instead.
 */
export function useScrolled<T extends HTMLElement>(offset: NonNullable<Parameters<typeof useScroll>[0]>["offset"]) {
  const ref = useRef<T>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset });
  return [ref, useTransform(scrollYProgress, (v) => v)] as const;
}

/**
 * Comes in with the scroll rather than on a timer: tipped back in 3D, or in from one side, or a little small, and
 * straight by the time its top is a third of the way down the screen. Scrolling back plays it backwards.
 */
export function ScrollIn({
  children,
  className,
  from = "below",
}: {
  children: ReactNode;
  className?: string;
  from?: "below" | "left" | "right" | "grow";
}) {
  const still = useReducedMotion();
  const [ref, p] = useScrolled<HTMLDivElement>(["start end", "start 0.35"]);
  const k = useTransform(p, settle);
  const side = from === "left" ? -1 : from === "right" ? 1 : 0;
  const y = useTransform(k, (v) => (from === "grow" ? 40 : side ? 30 : 90) * (1 - v));
  const x = useTransform(k, (v) => side * 70 * (1 - v));
  const rotateX = useTransform(k, (v) => (from === "below" ? 18 : 0) * (1 - v));
  const rotateY = useTransform(k, (v) => -side * 14 * (1 - v));
  const scale = useTransform(k, (v) => 1 - (from === "grow" ? 0.1 : 0.06) * (1 - v));
  const opacity = useTransform(k, (v) => 0.15 + 0.85 * Math.min(1, v * 1.6));
  if (still) return <div className={className}>{children}</div>;
  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ x, y, rotateX, rotateY, scale, opacity, transformPerspective: 1400, transformOrigin: "50% 0%" }}
    >
      {children}
    </motion.div>
  );
}

/** A paragraph whose words light up one after another as it scrolls up the screen. */
export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const still = useReducedMotion();
  const [ref, p] = useScrolled<HTMLParagraphElement>(["start 0.9", "end 0.55"]);
  const words = text.split(" ");
  if (still) return <p className={className}>{text}</p>;
  return (
    <motion.p ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, i) => (
          <Fragment key={i}>
            <Word p={p} from={i / words.length} to={(i + 1) / words.length}>
              {word}
            </Word>{" "}
          </Fragment>
        ))}
      </span>
    </motion.p>
  );
}

function Word({ p, from, to, children }: { p: MotionValue<number>; from: number; to: number; children: string }) {
  const opacity = useTransform(p, (v) => 0.18 + 0.82 * Math.min(1, Math.max(0, (v - from) / (to - from))));
  return (
    <motion.span style={{ opacity }}>
      {children}
    </motion.span>
  );
}
