"use client";

import { useEffect, useRef } from "react";
import { A, DOT, INK, T } from "@/components/dat-mark";

/**
 * The DAT mark set in type, like a plotter drawing made of words: every character cell inside the
 * logo's shape carries the next letter of a phrase ("digital·academic·twin·…"), and the field around
 * it ripples with faint symbols.
 *
 * - On load the letters decode out of noise, sweeping across the mark.
 * - Near the pointer, characters scramble and glow.
 * - Entering the mark rewrites it with the next phrase, spreading out from the pointer.
 *
 * One canvas, redrawn at ~30fps only while it is on screen and the tab is visible.
 * With reduced motion it is drawn once, still.
 */
const PHRASES = ["digital·academic·twin·", "price·of·a·decision·", "students·like·you·", "know·before·you·drop·"];
const NOISE = " .·:-~=+*";
const GLYPHS = "!<>-_\\/[]{}=+*^?#%&@$01";
const LOGO_W = 668;
const LOGO_H = 284;

type Kind = 0 | 1 | 2 | 3; // nothing, ink (D, T), the A, the dot

export function AsciiMark({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Shapes, tested in the logo's own coordinates on a scratch context.
    const probe = document.createElement("canvas").getContext("2d")!;
    const shapes: [Path2D, Kind][] = [
      ...INK.map((d) => [new Path2D(d), 1] as [Path2D, Kind]),
      [new Path2D(T), 1],
      [new Path2D(A), 2],
      [new Path2D(DOT), 3],
    ];

    const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-plex-mono").trim() || "ui-monospace";
    // Character cell: finer on narrow screens so the mark keeps its shape.
    let CELL_W = 8;
    let CELL_H = 15;
    let FONT_PX = 12.5;
    let cols = 0;
    let rows = 0;
    let kind = new Uint8Array(0);
    let edge = new Uint8Array(0);
    let order = new Int32Array(0); // index of each logo cell in reading order (where its letter comes from)
    let reveal = new Float32Array(0); // time (ms) each logo cell settles into its letter
    let seed = new Float32Array(0);
    let logoCells: number[] = [];
    let box = { x0: 0, y0: 0, x1: 0, y1: 0 };
    let phrase = 0;
    const pointer = { x: -9999, y: -9999, inside: false };
    let lastRewrite = -9999;
    const start = performance.now();
    let laidOut = false;

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = rect.width < 640;
      CELL_W = small ? 6 : 8;
      CELL_H = small ? 11 : 15;
      FONT_PX = small ? 9.5 : 12.5;
      cols = Math.ceil(rect.width / CELL_W);
      rows = Math.ceil(rect.height / CELL_H);
      const n = cols * rows;
      kind = new Uint8Array(n);
      edge = new Uint8Array(n);
      order = new Int32Array(n);
      reveal = new Float32Array(n);
      seed = new Float32Array(n);

      // The mark fills the page's [data-mark-slot] (kept as large as fits, centred); without one, the middle.
      const slot = canvas.parentElement?.querySelector<HTMLElement>("[data-mark-slot]")?.getBoundingClientRect();
      const area = slot
        ? { x: slot.left - rect.left, y: slot.top - rect.top, w: slot.width, h: slot.height }
        : { x: rect.width * 0.06, y: rect.height * 0.3, w: rect.width * 0.88, h: rect.height * 0.4 };
      const s = Math.min(area.w / LOGO_W, area.h / LOGO_H);
      const w = LOGO_W * s;
      const h = LOGO_H * s;
      const ox = area.x + (area.w - w) / 2;
      const oy = area.y + (area.h - h) / 2;
      box = { x0: ox, y0: oy, x1: ox + w, y1: oy + h };

      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          seed[i] = Math.random();
          const lx = (c * CELL_W + CELL_W / 2 - ox) / s;
          const ly = (r * CELL_H + CELL_H / 2 - oy) / s;
          if (lx < -10 || ly < -10 || lx > LOGO_W + 10 || ly > LOGO_H + 10) continue;
          for (const [path, k] of shapes)
            if (probe.isPointInPath(path, lx, ly)) {
              kind[i] = k;
              break;
            }
        }
      let k = 0;
      logoCells = [];
      const introduced = laidOut;
      laidOut = true;
      for (let i = 0; i < n; i++) {
        if (!kind[i]) continue;
        logoCells.push(i);
        const c = i % cols;
        const r = (i / cols) | 0;
        edge[i] = +(c === 0 || r === 0 || !kind[i - 1] || !kind[i + 1] || !kind[i - cols] || !kind[i + cols]);
        order[i] = k++;
        // Intro (first layout only — a resize must not replay it): settle left to right with a little scatter.
        reveal[i] = still || introduced ? 0 : 250 + (c / cols) * 1100 + seed[i] * 350;
      }
    };

    // Rewrite the mark with the next phrase, rippling out from (x, y).
    const rewrite = (x: number, y: number, now: number) => {
      phrase = (phrase + 1) % PHRASES.length;
      lastRewrite = now;
      for (let i = 0; i < kind.length; i++) {
        if (!kind[i]) continue;
        const dx = (i % cols) * CELL_W - x;
        const dy = ((i / cols) | 0) * CELL_H - y;
        reveal[i] = now - start + Math.hypot(dx, dy) * 1.6 + seed[i] * 220;
      }
    };

    const glyph = (i: number, t: number) => GLYPHS[((seed[i] * 997 + t * 0.03) | 0) % GLYPHS.length];

    const draw = (now: number) => {
      const t = now - start;
      const W = canvas.width / Math.min(2, devicePixelRatio || 1);
      const H = canvas.height / Math.min(2, devicePixelRatio || 1);
      ctx.clearRect(0, 0, W, H);
      ctx.textBaseline = "middle";
      ctx.direction = "ltr"; // cells are laid out left to right whatever the page direction
      ctx.textAlign = "left";
      const text = PHRASES[phrase];
      // Follow the page's theme on every frame, so the toggle takes effect at once.
      const dark = document.documentElement.classList.contains("dark");
      const sweep = ((t / 5200) % 1.6) - 0.3; // a shimmer crossing the mark every few seconds

      const near = (x: number, y: number) => {
        const d = Math.hypot(x - pointer.x, y - pointer.y);
        return d < 140 ? 1 - d / 140 : 0;
      };

      // Pass 1 — the field: slow diagonal waves of faint symbols, quiet around the mark so it reads,
      // brighter and restless near the pointer.
      ctx.font = `${FONT_PX}px ${mono}`;
      for (let r = 0; r < rows; r++) {
        const y = r * CELL_H + CELL_H / 2;
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (kind[i]) continue;
          const x = c * CELL_W;
          const n = near(x, y);
          const wave = still ? 0.5 : 0.5 + 0.5 * Math.sin(c * 0.11 - r * 0.21 + t * 0.0009) * Math.cos(r * 0.07 + t * 0.0004 + c * 0.03);
          const v = wave * 0.75 + seed[i] * 0.25;
          if (v < 0.5 && n < 0.05) continue;
          const ch = n > 0.3 && seed[i] < n ? glyph(i, t) : NOISE[Math.min(NOISE.length - 1, (v * NOISE.length) | 0)];
          if (ch === " ") continue;
          // distance outside the mark's box: a calm margin of ~3 cells around it
          const gx = Math.max(box.x0 - x, 0, x - box.x1);
          const gy = Math.max(box.y0 - y, 0, y - box.y1);
          const calm = Math.min(1, Math.hypot(gx, gy) / 48);
          const a = (0.025 + Math.max(0, v - 0.5) * 0.18) * (0.25 + 0.75 * calm) + n * n * 0.55;
          ctx.fillStyle = dark
            ? n > 0.05 ? `rgba(143,176,255,${a})` : `rgba(200,214,240,${a})`
            : n > 0.05 ? `rgba(42,91,215,${a * 0.9})` : `rgba(30,47,82,${a * 0.8})`;
          ctx.fillText(ch, x, y);
        }
      }

      // Pass 2 — the mark, in a heavier weight on top.
      ctx.font = `500 ${FONT_PX + 0.5}px ${mono}`;
      const span = box.x1 - box.x0;
      for (const i of logoCells) {
        const k = kind[i];
        const x = (i % cols) * CELL_W;
        const y = ((i / cols) | 0) * CELL_H + CELL_H / 2;
        const n = near(x, y);
        const settled = t >= reveal[i];
        const scramble = !settled || (n > 0.25 && seed[i] < n * 0.45 && ((t / 90 + seed[i] * 7) | 0) % 3 === 0);
        const ch = scramble ? glyph(i, t) : text[order[i] % text.length];
        const fx = (x - box.x0) / span;
        const shine = Math.max(0, 1 - Math.abs(fx - sweep) * 6) * 0.5;
        const lift = Math.min(1, n * 0.9 + shine + edge[i] * 0.2);
        // The A runs from light to brand blue across its width, like the logo's gradient.
        const g = Math.min(1, Math.max(0, (fx - 0.44) / 0.36));
        if (dark) {
          if (!settled) ctx.fillStyle = `rgba(143,176,255,${0.35 + seed[i] * 0.4})`;
          else if (k === 1) ctx.fillStyle = `rgba(${Math.round(232 - lift * 40)},${Math.round(240 - lift * 20)},255,${0.78 + lift * 0.22})`;
          else if (k === 3) ctx.fillStyle = `rgba(${Math.round(122 + lift * 80)},${Math.round(162 + lift * 60)},255,1)`;
          else ctx.fillStyle = `rgba(${Math.round(125 - g * 70 + lift * 90)},${Math.round(165 - g * 65 + lift * 70)},255,${0.9 + lift * 0.1})`;
        } else {
          // Light: the logo's own inks — navy D and T, blue A and dot; the pointer lights them toward brand blue.
          if (!settled) ctx.fillStyle = `rgba(42,91,215,${0.3 + seed[i] * 0.4})`;
          else if (k === 1) ctx.fillStyle = `rgba(${Math.round(30 + lift * 12)},${Math.round(47 + lift * 44)},${Math.round(82 + lift * 133)},${0.88 + lift * 0.12})`;
          else if (k === 3) ctx.fillStyle = `rgba(42,91,215,1)`;
          else ctx.fillStyle = `rgba(${Math.round(79 - g * 37 + lift * 30)},${Math.round(130 - g * 39 + lift * 40)},${Math.round(240 - g * 25)},${0.92 + lift * 0.08})`;
        }
        ctx.fillText(ch, x, y);
      }
    };

    let frame = 0;
    let last = 0;
    let visible = true;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < 33) return; // ~30fps is plenty for type
      last = now;
      draw(now);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return onLeave();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      const inside = pointer.x > box.x0 && pointer.x < box.x1 && pointer.y > box.y0 && pointer.y < box.y1;
      const now = performance.now();
      if (inside && !pointer.inside && now - lastRewrite > 1400) rewrite(pointer.x, pointer.y, now);
      pointer.inside = inside;
    };
    const onLeave = () => {
      pointer.x = pointer.y = -9999;
      pointer.inside = false;
    };

    let ready = true;
    const resize = new ResizeObserver(() => {
      layout();
      if (still && ready) draw(performance.now());
    });
    const themeWatch = new MutationObserver(() => still && draw(performance.now() + 1e6));
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));

    // Wait for the mono font so the first frame isn't drawn in a fallback face.
    document.fonts.ready.then(() => {
      if (!ready) return;
      layout();
      resize.observe(canvas);
      if (still) draw(performance.now() + 1e6);
      else {
        seen.observe(canvas);
        // On the window: the page's content sits above the canvas, and the field should still answer the pointer.
        addEventListener("pointermove", onMove, { passive: true });
        document.documentElement.addEventListener("pointerleave", onLeave);
        frame = requestAnimationFrame(loop);
      }
    });

    return () => {
      ready = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      themeWatch.disconnect();
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
