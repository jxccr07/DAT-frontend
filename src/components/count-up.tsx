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
    el.textContent = (0).toFixed(decimals);
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / duration);
          el.textContent = (value * (1 - Math.pow(1 - p, 3))).toFixed(decimals);
          if (p < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = final;
    };
  }, [value, decimals, duration, final]);

  return (
    <span ref={ref} className={className} suppressHydrationWarning>
      {final}
    </span>
  );
}
