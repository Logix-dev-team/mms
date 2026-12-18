"use client";

import { useEffect, useRef, useState } from "react";

/**
 * True once the element has come into view, and from the start for people who asked for less motion, so they get the
 * finished picture straight away.
 */
export function useSeen<T extends Element>(threshold = 0.3) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSeen(true);
      return;
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        setSeen(true);
      },
      { threshold },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

/** Counts to a number once `go` is true, in about `ms`, easing out: from zero, then from wherever it was. */
export function useCount(to: number, go: boolean, ms = 900) {
  const [now, setNow] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (!go) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      last.current = to;
      setNow(to);
      return;
    }
    const begin = performance.now();
    const from = last.current;
    let frame = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - begin) / ms);
      last.current = from + (to - from) * (1 - (1 - p) ** 3);
      setNow(last.current);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, go, ms]);
  return now;
}
