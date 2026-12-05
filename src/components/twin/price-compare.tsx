"use client";

import { useState } from "react";
import clsx from "clsx";
import { format, type Dictionary } from "@/i18n/types";
import { qty, type Units } from "@/i18n/plural";
import { per100 } from "./twin-format";
import type { TwinComparison, TwinDecision, TwinHeadline } from "@/lib/types";

type T = Dictionary["twin"];
type Side = "with" | "without";
type Impact = "small" | "medium" | "large";

const impactTone: Record<Impact, string> = {
  small: "bg-surface-2 text-muted",
  medium: "bg-warn-soft text-warn",
  large: "bg-bad-soft text-bad",
};

const dots = (share: number) => Math.max(0, Math.min(100, Math.round(share * 100)));

/**
 * The price of a decision, both roads side by side so they can never read the same:
 * one plain verdict, two cards (tap one to look at it), 100 students where the gap
 * between the roads is marked, and the hours behind the plan that each road ended with.
 */
export function PriceCompare({ h, c, action, t, units, impact }: { h: TwinHeadline; c: TwinComparison | null; action: TwinDecision["action"]; t: T; units: Units; impact: Impact | null }) {
  const [side, setSide] = useState<Side>("with");
  const [peek, setPeek] = useState<Side | null>(null);
  const shown = peek ?? side;

  const share = { with: h.delayed_with, without: h.delayed_without };
  const hours = c ? { with: c.gap_with, without: c.gap_without } : null;
  const n = { with: dots(share.with), without: dots(share.without) };
  const low = Math.min(n.with, n.without);
  const high = Math.max(n.with, n.without);
  const higherSide: Side = n.with >= n.without ? "with" : "without";
  const points = Math.round((share.with - share.without) * 100);
  const extraHours = hours ? hours.with - hours.without : 0;

  const a = per100(share.with, t);
  const b = per100(share.without, t);
  const verdict =
    // A few points on a small chance says little; when that's all there is, the hours are the real price.
    points >= 5 || (points >= 2 && extraHours < 1.5)
      ? format(t.verdictUp[action], { a, b })
      : extraHours >= 1.5
        ? format(t.verdictHours[action], { h: qty(units, "hours", Math.round(extraHours)) })
        : points <= -2
          ? format(t.verdictDown, { a, b })
          : t.verdictFlat;

  const delayedNow = n[shown];
  const extraNow = shown === higherSide ? high - low : 0;

  return (
    <section className="space-y-4">
      <p className="text-[15px] leading-7 font-semibold text-balance">
        {impact && (points >= 2 || extraHours >= 1.5) && (
          <span className={clsx("me-2 inline-flex translate-y-[-1px] rounded-sm px-1.5 py-px align-middle text-[11px] font-semibold", impactTone[impact])}>{t.impact[impact]}</span>
        )}
        {verdict}
      </p>

      {/* The two roads: tap one to look at its students */}
      <div className="grid grid-cols-2 gap-2" onPointerLeave={() => setPeek(null)}>
        {(["with", "without"] as const).map((key) => {
          const on = shown === key;
          const bad = key === "with";
          return (
            <button
              key={key}
              type="button"
              aria-pressed={side === key}
              onClick={() => setSide(key)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(key)}
              onFocus={() => setPeek(null)}
              className={clsx(
                "relative overflow-hidden rounded-md border p-3 text-start transition-[border-color,background-color,box-shadow] duration-300",
                on ? (bad ? "border-bad/50 bg-bad-soft/40 shadow-sm" : "border-ok/50 bg-ok-soft/40 shadow-sm") : "border-line bg-surface hover:border-line-2",
              )}
            >
              <span className={clsx("absolute inset-x-0 top-0 h-1 ltr:origin-left rtl:origin-right transition-transform duration-300", bad ? "bg-bad" : "bg-ok", on ? "scale-x-100" : "scale-x-0")} aria-hidden />
              <span className="block text-sm font-semibold">{t.view[key][action]}</span>
              <span className="mt-2 flex items-baseline gap-1.5">
                <span
                  data-share={key}
                  className={clsx(
                    "font-bold tracking-tight tabular-nums transition-colors",
                    share[key] * 100 < 0.5 || share[key] * 100 > 99.5 ? "text-xl leading-9" : "text-4xl leading-9",
                    on ? (bad ? "text-bad" : "text-ok") : "text-fg",
                  )}
                >
                  {per100(share[key], t)}
                </span>
              </span>
              <span className="mt-1 block text-xs leading-5 text-muted">{t.delayedShort}</span>
            </button>
          );
        })}
      </div>

      {/* 100 students like you, on the road being looked at */}
      <figure className="rounded-md border border-line bg-surface-2/40 p-3">
        <figcaption className="mb-2.5 flex items-baseline justify-between gap-2 text-xs">
          <span className="font-semibold">{t.per100Like}</span>
          <span className="text-muted">{t.view[shown][action]}</span>
        </figcaption>
        <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1 sm:gap-1.5" role="img" aria-label={`${t.view[shown][action]}: ${per100(share[shown], t)} ${t.delayedShort}`}>
          {Array.from({ length: 100 }, (_, i) => {
            const delayed = i < delayedNow;
            const gap = i >= low && i < low + extraNow;
            return (
              <span
                key={i}
                className={clsx(
                  "aspect-square rounded-full transition-[background-color,transform,box-shadow] duration-300",
                  delayed ? (gap ? "bg-warn ring-2 ring-warn/30" : "bg-bad") : i >= low && i < high ? "bg-ok/25 ring-1 ring-ok/50 ring-inset" : "bg-line",
                  delayed && "scale-110",
                )}
                style={{ transitionDelay: `${(i % 20) * 8 + Math.floor(i / 20) * 20}ms` }}
              />
            );
          })}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          <li className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-bad" aria-hidden />
            {t.legendDelayed}
          </li>
          {high > low && (
            <li className="flex items-center gap-1.5">
              <span className={clsx("size-2 rounded-full", shown === higherSide ? "bg-warn" : "bg-ok/25 ring-1 ring-ok/50 ring-inset")} aria-hidden />
              {format(t.legendGap, { n: high - low })}
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-line" aria-hidden />
            {t.legendOnTime}
          </li>
        </ul>
      </figure>

      {/* Hours behind the plan, both roads on one scale: the cost that remains even when a full semester's delay is rare */}
      {hours && (
        <div className="rounded-md border border-line p-3">
          <p className="mb-2.5 flex items-baseline justify-between gap-2 text-xs">
            <span>
              <span className="block font-semibold">{t.hoursTitle}</span>
              {/* The hours come from the general comparison: say so when the shares above are this course's own. */}
              {action === "drop" && <span className="mt-0.5 block text-[11px] text-muted">{t.hoursGeneral}</span>}
            </span>
            {Math.abs(extraHours) >= 0.5 && (
              <span className={clsx("font-semibold", extraHours > 0 ? "text-bad" : "text-ok")}>
                {format(extraHours > 0 ? t.hoursMore : t.hoursLess, { h: qty(units, "hours", Math.abs(Math.round(extraHours))) })}
                {Math.abs(extraHours) >= 2.5 && <span className="font-normal text-muted"> · {format(t.aboutCourses, { courses: qty(units, "courses", Math.max(1, Math.round(Math.abs(extraHours) / 3))) })}</span>}
              </span>
            )}
          </p>
          <div className="space-y-2">
            {(["with", "without"] as const).map((key) => {
              const max = Math.max(hours.with, hours.without, 1);
              const on = shown === key;
              return (
                <button key={key} type="button" tabIndex={-1} aria-hidden onClick={() => setSide(key)} className="flex w-full items-center gap-2 text-start text-xs">
                  <span className={clsx("w-20 shrink-0 truncate transition-colors", on ? "font-semibold text-fg" : "text-muted")}>{t.view[key][action]}</span>
                  <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className={clsx("absolute inset-y-0 start-0 rounded-full transition-[width,opacity] duration-500", key === "with" ? "bg-bad" : "bg-ok", !on && "opacity-40")}
                      style={{ width: `${(Math.max(0, hours[key]) / max) * 100}%` }}
                    />
                  </span>
                  <span className="w-16 shrink-0 text-end tabular-nums">{qty(units, "hours", Math.round(hours[key]))}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
