"use client";

import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";

/**
 * The DAT mark as a vector, so it can move: it draws itself when the page first loads,
 * draws again when hovered, and its blue dot hops while the next page is loading.
 * Geometry traced from public/brand/dat-mark.png (668×284).
 */
export const INK = [
  "M54 12H167A133 133 0 0 1 167 277H82L111 226H167A81 81 0 0 0 167 63H54Z", // D
  "M7 228H60V277H7Z", // D's foot
];
export const A = "M348 13H378Q393 25 401 48L524 271Q527 277 519 277H466Q456 277 450 266L359 98L323 162Q317 167 317 157V136L306 88Z";
export const T = "M411 12H664L638 60H571V277H556C530 277 516 260 516 226V60H437Z";
export const DOT = "M60 139H99Q105 139 105 145V183Q105 189 99 189H60Q54 189 54 183V145Q54 139 60 139Z";

type Props = {
  /** On the navy header the letters are white; elsewhere they follow the theme (navy / light). */
  onDark?: boolean;
  /** Hop the dot while an in-app link is loading (the header's mark). */
  loadingIndicator?: boolean;
  className?: string;
  title: string;
};

export function DatMark({ onDark, loadingIndicator, className, title }: Props) {
  const gradient = useId();
  const [drawing, setDrawing] = useState(true);
  // The dot hops from a click on an in-app link until the address changes (or 8s pass).
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  // Drawn once on load (the header stays mounted across in-app navigation, so it doesn't redraw on every page).
  useEffect(() => {
    const t = setTimeout(() => setDrawing(false), 2400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!loadingIndicator) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      const from = location.pathname;
      const started = Date.now();
      setLoading(true);
      clearInterval(timer.current);
      // Watching the address directly keeps this out of React's routing hooks (the header is static).
      timer.current = setInterval(() => {
        if (location.pathname !== from || Date.now() - started > 8000) {
          clearInterval(timer.current);
          setLoading(false);
        }
      }, 80);
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clearInterval(timer.current);
    };
  }, [loadingIndicator]);

  const redraw = () => {
    if (drawing || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setDrawing(true);
    setTimeout(() => setDrawing(false), 2400);
  };

  return (
    <svg
      viewBox="0 0 668 284"
      role="img"
      aria-label={title}
      onPointerEnter={redraw}
      className={clsx("dat-mark overflow-visible", onDark ? "text-white" : "text-[#1e2f52] dark:text-white", drawing && "is-drawing", loading && "is-loading", className)}
    >
      <title>{title}</title>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={onDark ? "#7aa2ff" : "#4f82f0"} />
          <stop offset="1" stopColor="#2a5bd7" />
        </linearGradient>
      </defs>
      {INK.map((d, i) => (
        <path key={d} d={d} pathLength={1} fill="currentColor" style={{ "--i": i } as React.CSSProperties} />
      ))}
      <path className="dat-dot" d={DOT} pathLength={1} fill={onDark ? "#7aa2ff" : "#2a5bd7"} data-c style={{ "--i": 2, "--c": onDark ? "#7aa2ff" : "#2a5bd7" } as React.CSSProperties} />
      <path d={A} pathLength={1} fill={`url(#${gradient})`} data-c style={{ "--i": 3, "--c": "#5b8cff" } as React.CSSProperties} />
      <path d={T} pathLength={1} fill="currentColor" style={{ "--i": 4 } as React.CSSProperties} />
    </svg>
  );
}
