"use client";

import Link from "next/link";
import { ArrowLeftRight, BellRing, ChevronDown, Info, Plus, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import { format, type Dictionary, type Locale } from "@/i18n/types";
import { qty, type Units } from "@/i18n/plural";
import { Ltr, richFormat } from "@/components/rich-format";
import type { TwinComparison, TwinCourseRef, TwinDecision, TwinHeadline } from "@/lib/types";
import { ComparisonBars } from "./comparison-bars";
import { cohortLine, pct, rangePct } from "./twin-format";
import { MeetingRequest } from "./meeting-request";
import { PriceCompare } from "./price-compare";

type Props = {
  decision: TwinDecision;
  locale: Locale;
  t: Dictionary["twin"];
  units: Units;
  onDropInstead?: (course: TwinCourseRef) => void;
  onAdd?: (course: TwinCourseRef) => void;
  disabled?: boolean;
  /** Opt-in consent to alert the advisor about this drop (only offered when the drop is costly). */
  notifyAdvisor?: boolean;
  onNotifyAdvisorChange?: (value: boolean) => void;
};

type Impact = "small" | "medium" | "large";

/** Effect size from the headline: points added to the chance of a semester's delay (plus extra hours for the general view). */
function impactOfHeadline(h: TwinHeadline, c: TwinComparison | null): Impact {
  const points = (h.delayed_with - h.delayed_without) * 100;
  const byPoints: Impact = points >= 15 ? "large" : points >= 5 ? "medium" : "small";
  if (h.source === "course" || !c) return byPoints;
  const byHours = impactOf(c);
  const order: Impact[] = ["small", "medium", "large"];
  return order[Math.max(order.indexOf(byPoints), order.indexOf(byHours))];
}

/** Effect size in plain words, from extra hours behind and the change in chance of a semester's delay. */
function impactOf(c: TwinComparison): Impact {
  const extra = c.gap_with - c.gap_without;
  const chance = c.delayed_with - c.delayed_without;
  if (extra >= 4.5 || chance >= 0.25) return "large";
  if (extra >= 1.5 || chance >= 0.1) return "medium";
  return "small";
}


/**
 * "Price of the decision": one big number for the side the student is looking at
 * (drop it / keep it), the 100-students grid, both sides as bars, two facts, the
 * optional advisor alert, and everything else behind one disclosure.
 */
export function DecisionCost({ decision: d, locale, t, units, onDropInstead, onAdd, disabled, notifyAdvisor = false, onNotifyAdvisorChange }: Props) {
  const c = d.comparison;
  const h = d.headline;
  const course = d.course_stats;
  const impact = h ? impactOfHeadline(h, c) : null;

  // Only show the course line when it says something the general comparison doesn't.
  const courseAddsInfo =
    h?.source !== "course" &&
    d.action === "drop" &&
    course?.delayed_if_dropped != null &&
    course.delayed_if_kept != null &&
    (!c || Math.abs(course.delayed_if_dropped - c.delayed_with) >= 0.02 || Math.abs(course.delayed_if_kept - c.delayed_without) >= 0.02);

  // The other side of a drop: what keeping the course looked like for students like you (fail rate, typical grade).
  const keepSide = d.action === "drop" && course ? course : null;
  const failShare = keepSide ? Math.max(0, Math.min(1, 1 - keepSide.pass_rate)) : 0;
  const alternatives = keepSide ? d.alternatives.filter((a) => a.type !== "keep") : d.alternatives;
  const touch = "h-11 shrink-0 px-3 text-xs sm:h-9";

  return (
    <div className="space-y-4">
      {h ? (
        <section className="space-y-4">
          {/* Where the numbers come from: this course, or any drop for students in the same situation */}
          <p
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-semibold",
              h.source === "course" ? "bg-ok-soft text-ok" : "bg-surface-2 text-muted",
            )}
          >
            <Info className="size-3" aria-hidden />
            {h.source === "course"
              ? format(t.sourceTagCourse, { n: qty(units, "students", h.n_with + h.n_without) })
              : t.sourceTagGeneral}
          </p>

          <PriceCompare key={d.course?.id ?? d.action} h={h} c={c} action={d.action} t={t} units={units} impact={impact} />
        </section>
      ) : (
        <p className="rounded-md bg-surface-2 p-3 text-sm text-muted">{t.noData}</p>
      )}

      {/* Two facts about keeping it */}
      {keepSide && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-line p-3">
            <p className={clsx("text-2xl font-bold", failShare >= 0.3 ? "text-warn" : "text-ok")} dir="ltr">
              {pct(1 - failShare)}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted">{t.passFact}</p>
          </div>
          {keepSide.typical_letter && (
            <div className="rounded-md border border-line p-3">
              <p className="text-2xl font-bold" dir="ltr">
                {keepSide.typical_letter}
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted">{t.letterFact}</p>
            </div>
          )}
        </div>
      )}
      {keepSide && failShare >= 0.3 && (
        <p className="flex gap-2 rounded-md bg-warn-soft p-3 text-xs leading-5 text-warn">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {t.keepRisky}
        </p>
      )}

      {d.light_after && (
        <p className="flex gap-2 rounded-md bg-warn-soft p-3 text-sm text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {format(t.lightAfter, { h: qty(units, "hours", d.hours_after), min: qty(units, "hours", d.min_hours) })}
        </p>
      )}

      {/* One way to get the advisor in: a costly drop offers the alert (sent only if the student goes ahead); otherwise a meeting request */}
      {d.will_notify_advisor && onNotifyAdvisorChange && (
        <button
          type="button"
          role="switch"
          aria-checked={notifyAdvisor}
          onClick={() => onNotifyAdvisorChange(!notifyAdvisor)}
          className="flex w-full items-center gap-3 rounded-md bg-brand-soft p-3 text-start"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand text-brand-fg">
            <BellRing className="size-5" aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">{t.notifyShort}</span>
            <span className="block text-xs leading-5 text-muted">{t.notifyShortHint}</span>
          </span>
          <span aria-hidden className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors", notifyAdvisor ? "bg-brand" : "bg-line")}>
            <span
              className={clsx(
                "absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform start-0.5",
                notifyAdvisor && "ltr:translate-x-5 rtl:-translate-x-5",
              )}
            />
          </span>
        </button>
      )}

      {d.action === "drop" && d.has_advisor && !(d.will_notify_advisor && onNotifyAdvisorChange) && <MeetingRequest courseId={d.course?.id ?? null} locale={locale} t={t} className={touch} />}

      {/* Alternatives, sources and the method: on demand */}
      <details className="group rounded-md border border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <Info className="size-4 text-muted" aria-hidden />
            {alternatives.length > 0 ? format(t.showAlternatives, { n: alternatives.length }) : t.howCalc}
          </span>
          <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-4 border-t border-line p-4">
          {alternatives.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <span className="marker" aria-hidden />
                {t.alternatives}
              </h3>
              <ul className="space-y-2">
                {alternatives.map((alt) => (
                  <li key={alt.type} className="flex flex-col gap-2 rounded-md bg-surface-2 p-3 text-sm sm:flex-row sm:items-center">
                    <span className="flex-1">
                      {alt.type === "keep" &&
                        (alt.typical_letter
                          ? richFormat(t.altKeep, { p: pct(alt.pass_rate), letter: <Ltr>{alt.typical_letter}</Ltr> })
                          : format(t.altKeepNoLetter, { p: pct(alt.pass_rate) }))}
                      {alt.type === "drop_instead" && format(t.altDropInstead, { course: alt.course.name, p: pct(alt.delayed) })}
                      {alt.type === "add_course" && addCourseText(alt, t, units)}
                    </span>
                    {alt.type === "drop_instead" && onDropInstead && (
                      <button type="button" className={clsx("btn-outline", touch)} disabled={disabled} onClick={() => onDropInstead(alt.course)}>
                        <ArrowLeftRight className="size-3.5" aria-hidden />
                        {richFormat(t.switchDrop, { code: <Ltr>{alt.course.code}</Ltr> })}
                      </button>
                    )}
                    {alt.type === "add_course" && onAdd && (
                      <button type="button" className={clsx("btn-outline", touch)} disabled={disabled} onClick={() => onAdd(alt.course)}>
                        <Plus className="size-3.5" aria-hidden />
                        {richFormat(t.addCourse, { code: <Ltr>{alt.course.code}</Ltr> })}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1.5 text-xs leading-5 text-muted">
            <p>{cohortLine(d.cohort, t)}</p>
            {h && (
              <p>
                {h.source === "course"
                  ? format(t.sourceCourse, { a: qty(units, "students", h.n_with), b: qty(units, "students", h.n_without) })
                  : t.sourceGeneral}
              </p>
            )}
            {h?.range_with && h.range_without && (
              <p>
                {richFormat(t.rangeNote, {
                  with: t.actionWith[d.action],
                  without: t.actionWithout[d.action],
                  a: <Ltr>{rangePct(h.range_with)}</Ltr>,
                  b: <Ltr>{rangePct(h.range_without)}</Ltr>,
                })}
              </p>
            )}
            {keepSide && <p>{format(keepSide.band === "all" ? t.keepSourceAll : t.keepSource, { n: qty(units, "students", keepSide.n_taken) })}</p>}
            {keepSide && <p>{format(t.keepFailed, { n: 100 - Math.round((1 - failShare) * 100) })}</p>}
            <p>{t.caveat}</p>
          </div>

          {c && (
            <div>
              <h4 className="mb-2 text-xs font-semibold">{t.generalLabel}</h4>
              <ComparisonBars comparison={c} decision={d.action} units={units} t={t} />
            </div>
          )}
          {courseAddsInfo && course && (
            <div>
              <h4 className="mb-1 text-xs font-semibold">
                {t.courseLabel}
                <span className="font-normal text-muted"> · {format(t.courseSample, { n: qty(units, "students", course.n_dropped) })}</span>
              </h4>
              <p className="text-sm">{format(t.courseSpecific, { a: pct(course.delayed_if_dropped!), b: pct(course.delayed_if_kept!) })}</p>
            </div>
          )}

          <Link href={`/${locale}/twin`} className="inline-flex min-h-11 items-center text-xs font-medium text-brand underline-offset-2 hover:underline sm:min-h-0">
            {t.how}
          </Link>
        </div>
      </details>
    </div>
  );
}

function addCourseText(alt: Extract<TwinDecision["alternatives"][number], { type: "add_course" }>, t: Dictionary["twin"], units: Units) {
  const p = alt.pass_rate != null ? pct(alt.pass_rate) : null;
  if (alt.is_retake && p) return format(t.altRetake, { course: alt.course.name, p });
  if (alt.reaches_min) return p ? format(t.altAdd, { course: alt.course.name, p }) : format(t.altAddNoRate, { course: alt.course.name });
  const short = qty(units, "hours", alt.shortfall_after);
  return p ? format(t.altAddPartial, { course: alt.course.name, short, p }) : format(t.altAddPartialNoRate, { course: alt.course.name, short });
}
