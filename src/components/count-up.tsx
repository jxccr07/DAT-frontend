"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * A number that counts up when it scrolls into view (once). The server renders the final value,
 * so without JavaScript, or with reduced motion, the right number is simply there.
 */
export function CountUp({ value, decimals = 0, duration = 1100, className }: { value: number; decimals?: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = value.toFixed(decimals);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The final number stays on screen until the count actually runs: a tab in the background, a
    // phone saving power or a screenshot never leaves a "0" behind.
    let frame = 0;
    let settle = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        if (document.hidden) return;
        const t0 = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / duration);
          el.textContent = (value * (1 - Math.pow(1 - p, 3))).toFixed(decimals);
          if (p < 1) frame = requestAnimationFrame(step);
        };
        el.textContent = (0).toFixed(decimals);
        frame = requestAnimationFrame(step);
        // If frames stop (the tab is hidden mid-count), land on the right number anyway.
        settle = window.setTimeout(() => {
          cancelAnimationFrame(frame);
          el.textContent = final;
        }, duration + 300);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      el.textContent = final;
    };
  }, [value, decimals, duration, final]);

  return (
    <span ref={ref} className={className} suppressHydrationWarning>
      {final}
    </span>
  );
}
