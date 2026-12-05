"use client";

import { useId, useMemo, useState } from "react";
import { Ban, Check, CircleHelp, GraduationCap, Minus, Plus, RotateCcw, Sun, X } from "lucide-react";
import clsx from "clsx";
import { format, type Dictionary } from "@/i18n/types";
import { qty, type Units } from "@/i18n/plural";
import type { TwinComparison, TwinTimeline } from "@/lib/types";
import { per100 } from "./twin-format";

type Choice = "pass" | "fail" | "drop";
type T = Dictionary["twin"];
type Term = TwinTimeline["terms"][number];

export type RoadStop = { term: Term | null; summer: boolean; hours: number };

/** Hours this term's courses add to the record, given what the student chose for each. */
function passedNow(data: TwinTimeline, choices: Record<number, Choice>) {
  return data.registered.reduce((sum, c) => sum + ((choices[c.id] ?? "pass") === "pass" ? c.hours : 0), 0);
}

/** Hours per main term needed to finish within the plan (before any cap). */
function neededPace(data: TwinTimeline, left: number) {
  const termsAfterThis = data.plan_terms_left - 1;
  return termsAfterThis > 0 ? Math.ceil(left / termsAfterThis) : null;
}

/**
 * Term by term, the way a student actually finishes: this term's results, then each
 * main term at the chosen load and, if chosen, each summer at the summer cap.
 * Failed and dropped courses stay in what is left (they have to be taken again).
 */
export function projectGraduation(data: TwinTimeline, choices: Record<number, Choice>, load: number, summers: boolean) {
  let left = Math.max(0, data.remaining_hours - passedNow(data, choices));
  const startLeft = left;
  const road: RoadStop[] = [{ term: data.terms[0] ?? null, summer: false, hours: 0 }];
  let mainIndex = 0;

  while (left > 0 && road.length < 80) {
    const current = data.terms[mainIndex];
    // A summer follows the second term of each year.
    if (summers && current?.semester === "second") {
      const take = Math.min(left, data.limits.summer_max_hours);
      left -= take;
      road.push({ term: { academic_year: current.academic_year, semester: "summer" }, summer: true, hours: take });
      if (left <= 0) break;
    }
    mainIndex++;
    const take = Math.min(left, Math.max(1, load));
    left -= take;
    road.push({ term: data.terms[mainIndex] ?? null, summer: false, hours: take });
  }

  // Delay = main terms used beyond what the plan allows (graduating in a summer costs no main term).
  const mainTermsUsed = road.filter((stop) => !stop.summer).length;
  return { road, left: startLeft, delay: mainTermsUsed - data.plan_terms_left };
}

export function TimeMachine({ data, t: twin, units, startLoad }: { data: TwinTimeline; t: T; units: Units; /** The load the standing card assumes: start from the same story. */ startLoad?: number | null }) {
  const t = twin.machine;
  const id = useId();
  const { min_hours: min, max_hours: max } = data.limits;

  // Default: the load the standing card assumes, so both tell the same story (the pace hint then says
  // what it would take to catch up); without one, the pace the plan needs, within the registration limits.
  const baseLeft = Math.max(0, data.remaining_hours - data.registered_hours);
  const basePace = neededPace(data, baseLeft);
  const baseLoad = Math.min(max, Math.max(min, startLoad ?? basePace ?? max));

  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [load, setLoad] = useState(baseLoad);
  const [summers, setSummers] = useState(false);

  const base = useMemo(() => projectGraduation(data, {}, baseLoad, false), [data, baseLoad]);
  const now = useMemo(() => projectGraduation(data, choices, load, summers), [data, choices, load, summers]);
  const changed = now.delay - base.delay;
  const touched = summers || load !== baseLoad || Object.values(choices).some((c) => c !== "pass");

  // What it would take to finish on time with the choices on screen.
  const pace = neededPace(data, now.left);
  const hoursThisTerm = data.registered.reduce((sum, c) => sum + ((choices[c.id] ?? "pass") === "drop" ? 0 : c.hours), 0);

  const label = (stop: RoadStop, k: number) =>
    stop.term ? `${t.semester[stop.term.semester]} ${stop.term.academic_year}` : format(t.afterTerms, { n: qty(units, "terms", k) });
  const grad = now.road[now.road.length - 1];

  // Show the plan's remaining terms too when the student finishes early.
  const planEnd = data.plan_terms_left - 1;
  const spare = Math.max(0, planEnd - (now.road.filter((s) => !s.summer).length - 1));
  let mainNo = 0;

  const evidence = buildEvidence(data, choices, hoursThisTerm, twin, t);

  const [help, setHelp] = useState(false);
  const late = now.delay > 0;
  const tried = Object.values(choices).some((c) => c !== "pass");
  const reset = () => {
    setChoices({});
    setLoad(baseLoad);
    setSummers(false);
  };

  return (
    <section className="card overflow-hidden" aria-labelledby={`${id}-title`}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
        <h2 id={`${id}-title`} className="flex items-center gap-2.5 font-semibold">
          <span className="marker" aria-hidden />
          {t.title}
        </h2>
        <div className="flex items-center gap-1">
          {touched && (
            <button type="button" className="btn-ghost h-9 px-2.5 text-xs" onClick={reset}>
              <RotateCcw className="size-3.5" aria-hidden />
              {t.reset}
            </button>
          )}
          <button
            type="button"
            className={clsx("grid size-9 place-items-center rounded-md border border-line text-muted hover:text-fg", help && "bg-surface-2 text-fg")}
            aria-expanded={help}
            aria-controls={`${id}-help`}
            aria-label={t.howItWorks}
            onClick={() => setHelp((v) => !v)}
          >
            <CircleHelp className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {help && (
        <div id={`${id}-help`} className="space-y-2 border-b border-line bg-surface-2 px-4 py-3 text-xs leading-5 text-muted sm:px-5">
          <p>{t.intro}</p>
          <p>{format(t.caveat, { h: qty(units, "hours", now.left) })}</p>
        </div>
      )}

      <div className="grid gap-0 lg:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
        {/* Result: where the choices lead */}
        <div className="space-y-5 border-b border-line p-4 sm:p-6 lg:border-e lg:border-b-0" aria-live="polite">
          <div>
            <p className="text-sm text-muted">{t.graduate}</p>
            <p className={clsx("mt-1 text-3xl leading-tight font-bold tracking-tight transition-colors", late && "text-bad")}>
              <bdi>{label(grad, now.road.length - 1)}</bdi>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <span className={clsx("inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-semibold", late ? "bg-bad-soft text-bad" : "bg-ok-soft text-ok")}>
                {!late && <Check className="size-3.5" aria-hidden />}
                {late
                  ? format(t.late, { n: qty(units, "terms", now.delay) })
                  : now.delay < 0
                    ? format(t.early, { n: qty(units, "terms", -now.delay) })
                    : t.onTime}
              </span>
              {changed !== 0 && (
                <span className={clsx("inline-flex rounded-sm px-2 py-1 text-xs font-semibold", changed > 0 ? "bg-bad-soft text-bad" : "bg-ok-soft text-ok")}>
                  {format(changed > 0 ? t.costs : t.saves, { n: qty(units, "terms", Math.abs(changed)) })}
                </span>
              )}
            </div>
          </div>

          {/* The road: one block per term from now to graduation */}
          <div>
            <ol className="flex flex-wrap gap-1.5" aria-label={t.roadLabel}>
              {now.road.map((stop, k) => {
                if (!stop.summer) mainNo++;
                const isGrad = k === now.road.length - 1;
                const beyond = !stop.summer ? mainNo - 1 > planEnd : mainNo - 1 >= planEnd;
                return (
                  <li
                    key={k}
                    title={`${label(stop, k)}${stop.hours ? ` · ${qty(units, "hours", stop.hours)}` : ""}`}
                    aria-label={`${label(stop, k)}${isGrad ? ` · ${t.graduate}` : ""}`}
                    className={clsx(
                      "grid h-10 place-items-center rounded-md text-xs font-semibold transition-colors",
                      stop.summer ? "w-7 shrink-0" : "min-w-9 max-w-16 flex-1",
                      k === 0
                        ? "bg-navy text-navy-fg dark:bg-brand dark:text-brand-fg"
                        : stop.summer
                          ? "bg-warn-soft text-warn"
                          : beyond
                            ? "border-[1.5px] border-dashed border-bad bg-bad-soft text-bad"
                            : "bg-brand-soft text-brand",
                      isGrad && "ring-2 ring-brand ring-offset-2 ring-offset-surface",
                    )}
                  >
                    {stop.summer ? <Sun className="size-3.5" aria-hidden /> : k === 0 ? t.nowShort : mainNo - 1}
                  </li>
                );
              })}
              {Array.from({ length: spare }, (_, i) => (
                <li key={`spare-${i}`} className="h-10 min-w-9 max-w-16 flex-1 rounded-md border border-dashed border-line" aria-hidden />
              ))}
              <li className="grid h-10 w-9 place-items-center text-brand" aria-hidden>
                <GraduationCap className="size-6" />
              </li>
            </ol>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
              <Legend className="bg-brand-soft ring-1 ring-brand/30 ring-inset">{t.legendPlan}</Legend>
              {late && <Legend className="border border-dashed border-bad bg-bad-soft">{t.legendExtra}</Legend>}
              {summers && <Legend className="bg-warn-soft ring-1 ring-warn/30 ring-inset">{t.legendSummer}</Legend>}
              {spare > 0 && <Legend className="border border-dashed border-line">{t.legendSpare}</Legend>}
            </p>
          </div>

          {tried && evidence.length > 0 && (
            <ul className="space-y-1.5 rounded-md bg-surface-2 p-3 text-xs leading-5">
              {evidence.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Controls: what if... */}
        <div className="space-y-5 p-4 sm:p-6">
          {data.registered.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-2.5 text-sm font-semibold">{t.thisTerm}</legend>
              <ul className="space-y-2">
                {data.registered.map((course) => {
                  const value = choices[course.id] ?? "pass";
                  return (
                    <li
                      key={course.id}
                      className={clsx(
                        "flex flex-col gap-2 rounded-md border p-2.5 ps-3 transition-colors sm:flex-row sm:items-center sm:gap-3",
                        value === "drop" ? "border-bad/50" : value === "fail" ? "border-warn/50" : "border-line",
                      )}
                    >
                      <span className="min-w-0 flex-1 text-sm">
                        <span dir="auto" className="block truncate font-medium">
                          {course.name}
                        </span>
                        <span className="text-xs text-muted" dir="ltr">
                          {course.code} · {qty(units, "hours", course.hours)}
                        </span>
                      </span>
                      <div role="radiogroup" aria-label={course.name} className="grid shrink-0 grid-cols-3 gap-0.5 rounded-md bg-surface-2 p-0.5">
                        {(["pass", "fail", "drop"] as const).map((c) => {
                          const Icon = choiceIcon[c];
                          return (
                            <button
                              key={c}
                              type="button"
                              role="radio"
                              aria-checked={value === c}
                              onClick={() => setChoices((prev) => ({ ...prev, [course.id]: c }))}
                              className={clsx(
                                "flex h-10 items-center justify-center gap-1.5 rounded-[5px] px-3 text-xs font-semibold transition sm:h-9",
                                value === c ? choiceTone[c] : "text-muted hover:text-fg",
                              )}
                            >
                              <Icon className="size-3.5" aria-hidden />
                              {t.choice[c]}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}

          <div className="rounded-md border border-line p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{t.loadLabel}</p>
                <p className="text-xs text-muted" dir="ltr">
                  {min} – {max}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-md bg-surface-2 p-1">
                <button
                  type="button"
                  className="grid size-10 place-items-center rounded-[5px] bg-surface text-fg shadow-sm disabled:opacity-40"
                  onClick={() => setLoad((v) => Math.max(min, v - 1))}
                  disabled={load <= min}
                  aria-label={`${t.loadLabel} −1`}
                >
                  <Minus className="size-4" aria-hidden />
                </button>
                <output className="min-w-16 text-center text-lg leading-tight font-bold" aria-live="polite">
                  {load}
                  <span className="block text-[10px] font-medium text-muted">{t.hoursUnit}</span>
                </output>
                <button
                  type="button"
                  className="grid size-10 place-items-center rounded-[5px] bg-surface text-fg shadow-sm disabled:opacity-40"
                  onClick={() => setLoad((v) => Math.min(max, v + 1))}
                  disabled={load >= max}
                  aria-label={`${t.loadLabel} +1`}
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
            </div>
            {pace != null && (
              <p className={clsx("mt-2.5 text-xs", pace > max && late ? "text-warn" : "text-muted")}>
                {pace <= Math.max(min, 0)
                  ? format(t.paceEasy, { n: qty(units, "hours", min) })
                  : pace <= max
                    ? (
                        <>
                          {format(t.pace, { n: qty(units, "hours", pace) })}
                          {pace !== load && (
                            <button type="button" onClick={() => setLoad(pace)} className="ms-1.5 font-semibold text-brand underline-offset-2 hover:underline">
                              {format(t.tryPace, { n: pace })}
                            </button>
                          )}
                        </>
                      )
                    : summers
                      ? now.delay <= 0
                        ? t.paceSummerOk
                        : format(t.paceOver, { n: qty(units, "hours", max) })
                      : format(t.paceOverSummer, { n: qty(units, "hours", max) })}
              </p>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={summers}
              onClick={() => setSummers((v) => !v)}
              className="mt-3.5 flex w-full items-center gap-3 border-t border-line pt-3.5 text-start"
            >
              <Sun className="size-4 shrink-0 text-warn" aria-hidden />
              <span className="flex-1">
                <span className="block text-sm font-semibold">{t.summers}</span>
                <span className="block text-xs text-muted">{format(t.summersHint, { n: qty(units, "hours", data.limits.summer_max_hours) })}</span>
              </span>
              <span aria-hidden className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors", summers ? "bg-brand" : "bg-line")}>
                <span className={clsx("absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform start-0.5", summers && "ltr:translate-x-5 rtl:-translate-x-5")} />
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

const choiceIcon = { pass: Check, fail: X, drop: Ban } as const;
const choiceTone: Record<Choice, string> = {
  pass: "bg-ok-soft text-ok",
  fail: "bg-warn-soft text-warn",
  drop: "bg-bad-soft text-bad",
};

function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={clsx("size-2.5 rounded-[2px]", className)} aria-hidden />
      {children}
    </span>
  );
}

/** What students like you went through after the choices on screen (descriptive, never a verdict). */
function buildEvidence(data: TwinTimeline, choices: Record<number, Choice>, hoursThisTerm: number, twin: T, t: T["machine"]) {
  const lines: string[] = [];
  // Two shares that read the same say nothing: say so instead of "X against X".
  const compare = (template: string, a: number, b: number, extra: Record<string, string | number> = {}) =>
    per100(a, twin) === per100(b, twin) ? format(t.evSame, { a: per100(a, twin) }) : format(template, { ...extra, a: per100(a, twin), b: per100(b, twin) });
  const pair = (template: string, c: TwinComparison) => compare(template, c.delayed_with, c.delayed_without);

  for (const course of data.registered) {
    const choice = choices[course.id];
    if (choice === "drop") {
      const s = course.stats;
      if (s?.delayed_if_dropped != null && s.delayed_if_kept != null) {
        lines.push(compare(t.evDropCourse, s.delayed_if_dropped, s.delayed_if_kept, { course: course.name }));
      } else if (data.evidence.drop) {
        lines.push(pair(t.evDrop, data.evidence.drop));
      }
    }
    if (choice === "fail" && course.stats) {
      lines.push(format(t.evFailCourse, { course: course.name, p: `${100 - Math.round(course.stats.pass_rate * 100)}%` }));
    }
  }
  if (Object.values(choices).includes("fail") && data.evidence.fail) lines.push(pair(t.evFail, data.evidence.fail));
  // Dropping into a light term (below the minimum) is its own known risk.
  const dropped = Object.values(choices).includes("drop");
  if (dropped && hoursThisTerm < data.limits.min_hours && data.evidence.light) {
    lines.push(format(pair(t.evLight, data.evidence.light), { min: data.limits.min_hours }));
  }

  // Nothing chosen yet: invite a try rather than repeat the status card's cohort line.
  if (lines.length === 0) lines.push(t.tryIt);
  // Same sentence can come from two dropped courses with general numbers: show it once.
  return [...new Set(lines)];
}
