"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { Loader2, Lock, Minus, Plus, Search, TriangleAlert, Unlock, X } from "lucide-react";
import clsx from "clsx";
import { decisionPreviewAction, dropCourseAction, registerCourseAction } from "@/lib/actions";
import { format, type Dictionary, type Locale } from "@/i18n/types";
import { qty, type Units } from "@/i18n/plural";
import { Ltr, richFormat } from "@/components/rich-format";
import { useToast } from "@/components/ui/toast";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import type { RegisteredCourse, Registration, RegistrationCourse, TwinCourseRef, TwinDecision } from "@/lib/types";
import { DecisionCost } from "@/components/twin/decision-cost";

type Props = {
  locale: Locale;
  overview: Registration;
  dict: Pick<Dictionary, "registration" | "errors" | "common" | "twin">;
  lightDecision: TwinDecision | null;
};

type Preview = { status: "loading" } | { status: "ready"; data: TwinDecision | null } | { status: "error" };

type Optimistic = { type: "add"; course: RegistrationCourse } | { type: "drop"; id: number };

export function RegistrationBoard({ locale, overview, dict, lightDecision }: Props) {
  const t = dict.registration;
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<RegisteredCourse | null>(null);
  const [preview, setPreview] = useState<Preview>({ status: "loading" });
  // Opt-in: the advisor is told about this drop only if the student ticks the box.
  const [notifyAdvisor, setNotifyAdvisor] = useState(false);
  const tw = dict.twin;
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Optimistic UI: the list updates instantly, then the server refresh confirms (or rolls back).
  const [registered, applyOptimistic] = useOptimistic(overview.registered, (list, action: Optimistic) =>
    action.type === "add"
      ? [...list, { record_id: -action.course.id, ...action.course }]
      : list.filter((course) => course.id !== action.id),
  );

  const registeredIds = new Set(registered.map((c) => c.id));
  const usedHours = registered.reduce((sum, c) => sum + c.hours, 0);
  const { max_hours: maxHours, min_hours: minHours } = overview.limits;
  const canEdit = overview.window_open && overview.semester !== null;

  const errorText = (code: string) => (dict.errors as Record<string, string>)[code] ?? dict.errors.unknown;

  const available = useMemo(() => {
    const q = query.trim().toLowerCase();
    return overview.available.filter(
      (course) =>
        !registeredIds.has(course.id) &&
        (!q || course.code.toLowerCase().includes(q) || course.name.toLowerCase().includes(q)),
    );
    // registeredIds is derived from `registered`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview.available, registered, query]);

  const add = (course: RegistrationCourse) => {
    setBusyId(course.id);
    startTransition(async () => {
      applyOptimistic({ type: "add", course });
      const result = await registerCourseAction(course.id, locale);
      setBusyId(null);
      if (result.ok) toast("success", format(t.added, { course: course.name }));
      else toast("error", errorText(result.code));
    });
  };

  // Before confirming a drop, show what happened to similar students who made the same choice.
  // The price of dropping each registered course is fetched ahead, one at a time, so the dialog
  // opens with its numbers instead of a loading state. It depends on the whole registration
  // (hours left after the drop), so it is refetched whenever the list changes.
  const previews = useRef(new Map<number, Promise<Preview>>());
  const fetchPreview = (courseId: number) => {
    let pending = previews.current.get(courseId);
    if (!pending) {
      pending = decisionPreviewAction("drop", courseId, locale).then(
        (result): Preview => (result.ok ? { status: "ready", data: result.data ?? null } : { status: "error" }),
      );
      previews.current.set(courseId, pending);
      // A failed fetch is retried the next time instead of being cached.
      void pending.then((p) => p.status === "error" && previews.current.delete(courseId));
    }
    return pending;
  };
  const registeredKey = overview.registered.map((c) => c.id).join(",");
  useEffect(() => {
    previews.current.clear();
    if (!canEdit) return;
    let cancelled = false;
    void (async () => {
      for (const course of overview.registered) {
        if (cancelled) return;
        await fetchPreview(course.id);
      }
    })();
    return () => {
      cancelled = true;
    };
    // fetchPreview only reads refs and the locale
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registeredKey, canEdit, locale]);

  const openId = useRef<number | null>(null);
  const askDrop = (course: RegisteredCourse) => {
    setConfirming(course);
    setNotifyAdvisor(false);
    setPreview({ status: "loading" });
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    openId.current = course.id;
    void fetchPreview(course.id).then((result) => {
      // Ignore a late answer for a course the student has already moved away from.
      if (openId.current === course.id) setPreview(result);
    });
  };

  const dropInstead = (ref: TwinCourseRef) => {
    const course = registered.find((c) => c.id === ref.id);
    if (course) askDrop(course);
  };

  const addInstead = (ref: TwinCourseRef) => {
    const course = overview.available.find((c) => c.id === ref.id);
    dialogRef.current?.close();
    if (course) add(course);
  };

  const confirmDrop = () => {
    const course = confirming;
    dialogRef.current?.close();
    if (!course) return;
    setBusyId(course.id);
    startTransition(async () => {
      applyOptimistic({ type: "drop", id: course.id });
      const result = await dropCourseAction(course.id, locale, notifyAdvisor);
      setBusyId(null);
      if (result.ok) toast("success", format(t.dropped, { course: course.name }));
      else toast("error", errorText(result.code));
    });
  };

  const units = dict.common.units;
  const room = maxHours - usedHours;
  const tone = usedHours > maxHours ? "bad" : usedHours < minHours ? "warn" : "ok";
  const toneChip = { ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad" }[tone];
  const state =
    tone === "bad" ? t.overMax : tone === "warn" ? format(t.belowMin, { h: qty(units, "hours", minHours - usedHours) }) : room > 0 ? format(t.roomLeft, { h: qty(units, "hours", room) }) : t.full;

  // The course the pointer (or keyboard focus) is on: drawn as a ghost block in the semester.
  const [preview2, setPreview2] = useState<RegistrationCourse | null>(null);
  const [showNoFit, setShowNoFit] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const FIRST = 8; // the best few first; the rest on request (a search shows every match)
  const fits = (c: RegistrationCourse) => usedHours + c.hours <= maxHours;
  const byPriority = (a: RegistrationCourse, b: RegistrationCourse) =>
    Number(b.is_recommended) - Number(a.is_recommended) || Number(b.is_retake) - Number(a.is_retake) || (b.twin?.pass_rate ?? 0) - (a.twin?.pass_rate ?? 0);
  const fitting = available.filter(fits).sort(byPriority);
  const notFitting = available.filter((c) => !fits(c)).sort(byPriority);
  const searching = query.trim() !== "";
  const head = searching || showMore ? fitting : fitting.slice(0, FIRST);
  const shown = showNoFit ? [...head, ...notFitting] : head;

  return (
    <div className="stagger mx-auto max-w-4xl space-y-8">
      {/* The semester: one bar of hour slots, each course a block as wide as its hours */}
      <section className="bp p-5 sm:p-6" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label-mono">{overview.semester?.name}</p>
          <span className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", canEdit ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad")}>
            {canEdit ? <Unlock className="size-3" aria-hidden /> : <Lock className="size-3" aria-hidden />}
            {canEdit ? t.windowOpen : t.windowClosed}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <p className="text-5xl leading-none font-bold tracking-tight tabular-nums">
            {usedHours}
            <span className="ms-2 text-lg font-medium tracking-normal text-muted">{format(t.ofHours, { max: maxHours })}</span>
          </p>
          <span className={clsx("rounded-full px-3 py-1 text-xs font-semibold", toneChip)}>{state}</span>
        </div>

        <SemesterSlots
          registered={registered}
          maxHours={maxHours}
          minHours={minHours}
          usedHours={usedHours}
          preview={preview2}
          canEdit={canEdit}
          busyId={busyId}
          onDrop={askDrop}
          t={t}
          units={units}
        />
        <p className="mt-3 text-xs text-muted">{registered.length === 0 ? t.noneRegistered : t.slotsHint}</p>

        {usedHours < minHours && lightDecision?.comparison && (
          <div className="mt-4 flex gap-2.5 rounded-lg bg-warn-soft p-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
            <div>
              <p className="font-semibold text-warn">{tw.lightTitle}</p>
              <p className="mt-0.5 text-xs leading-5 text-fg/80">
                {format(tw.lightBody, {
                  min: qty(units, "hours", minHours),
                  a: qty(units, "hours", lightDecision.comparison.gap_with),
                  b: qty(units, "hours", lightDecision.comparison.gap_without),
                })}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* One list to fill it from: what fits first, suggested courses on top */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t.addTitle}</h2>
          <label className="relative">
            <span className="sr-only">{t.search}</span>
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchShort}
              className="input h-10 w-44 rounded-full ps-9 transition-[width] duration-300 focus:w-64 max-sm:w-36 max-sm:focus:w-44"
            />
          </label>
        </div>

        {shown.length === 0 && notFitting.length === 0 ? (
          <EmptyState icon={Search} title={t.noneAvailable} />
        ) : (
          <ul className="space-y-2">
            {shown.map((course) => {
              const ok = fits(course);
              const busy = busyId === course.id;
              const pass = course.twin ? Math.round(course.twin.pass_rate * 10) : null;
              return (
                <li key={course.id}>
                  <button
                    type="button"
                    onClick={() => add(course)}
                    onPointerEnter={() => setPreview2(course)}
                    onPointerLeave={() => setPreview2(null)}
                    onFocus={() => setPreview2(course)}
                    onBlur={() => setPreview2(null)}
                    disabled={!canEdit || !ok || busyId !== null}
                    aria-label={`${t.add} ${course.name}`}
                    className={clsx(
                      "group flex w-full items-center gap-3.5 rounded-xl border border-line bg-surface p-3.5 text-start transition-[border-color,box-shadow,transform,opacity] duration-300 sm:p-4",
                      "enabled:hover:-translate-y-px enabled:hover:border-brand/45 enabled:hover:shadow-[0_12px_28px_-18px_rgb(30_47_82/0.35)] disabled:cursor-not-allowed",
                      !ok && "opacity-50",
                    )}
                  >
                    <span
                      className={clsx(
                        "grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-line-2 text-brand transition-colors duration-200",
                        ok && canEdit && "group-hover:border-brand group-hover:bg-brand group-hover:text-brand-fg",
                      )}
                      aria-hidden
                    >
                      {busy ? <Loader2 className="size-4 animate-spin" /> : ok ? <Plus className="size-4" /> : <Minus className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-x-2 gap-y-1 max-sm:flex-wrap">
                        <span dir="auto" className="font-semibold max-sm:w-full max-sm:leading-snug sm:truncate">
                          {course.name}
                        </span>
                        {course.is_recommended && <span className="shrink-0 rounded-full bg-brand-soft px-2 py-px text-[10.5px] font-bold text-brand">{t.suggested}</span>}
                        {course.is_retake && <span className="shrink-0 rounded-full bg-bad-soft px-2 py-px text-[10.5px] font-bold text-bad">{t.retake}</span>}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {qty(units, "hours", course.hours)} · {format(t.levelShort, { n: course.level })}
                        {course.has_lab && ` · ${t.hasLab}`} · <bdi className="font-mono text-[11px]">{course.code}</bdi>
                        {!ok && ` · ${t.wouldExceed}`}
                      </span>
                      {/* On a phone the pass rate goes under the details, so the name keeps the full width. */}
                      {pass !== null && (
                        <span className="mt-2 flex items-center gap-2 sm:hidden">
                          <PassDots pass={pass} />
                          <span className="text-[11px] text-muted">{richFormat(t.passOf, { n: <b className="text-fg">{pass}</b> })}</span>
                        </span>
                      )}
                    </span>
                    {pass !== null && course.twin && (
                      <span className="flex shrink-0 flex-col items-end gap-1.5 max-sm:hidden" title={format(tw.courseHint, { n: qty(units, "students", course.twin.n_taken) })}>
                        <PassDots pass={pass} />
                        <span className="text-[11px] text-muted">{richFormat(t.passOf, { n: <b className="text-fg">{pass}</b> })}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!searching && fitting.length > FIRST && (
          <button type="button" onClick={() => setShowMore((v) => !v)} className="mx-auto mt-3 block text-sm font-semibold text-brand hover:underline">
            {showMore ? t.showFewer : format(t.showMore, { n: fitting.length - FIRST })}
          </button>
        )}
        {notFitting.length > 0 && (
          <button type="button" onClick={() => setShowNoFit((v) => !v)} className="mx-auto mt-3 block text-sm text-muted hover:text-brand">
            {showNoFit ? t.hideNoFit : format(t.showNoFit, { n: notFitting.length })}
          </button>
        )}
      </section>

      {/* Drop confirmation with the price of the decision (native <dialog>: focus trap + Esc) */}
      <dialog
        ref={dialogRef}
        aria-labelledby="drop-title"
        // The close event arrives a moment later; if the dialog has already reopened for another course, keep it.
        onClose={() => setConfirming((current) => (dialogRef.current?.open ? current : null))}
        className="mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-xl border border-line bg-surface p-0 text-fg shadow-xl backdrop:bg-navy/60 sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[min(34rem,calc(100%-2rem))] sm:rounded-lg"
      >
        <div className="px-5 pt-3 pb-5 sm:p-6">
          <span aria-hidden className="mx-auto mb-4 block h-1 w-10 rounded-full bg-line sm:hidden" />
          <p className="inline-flex items-center gap-1.5 rounded-sm bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
            <span className="marker" aria-hidden />
            {tw.priceTitle}
          </p>
          <h2 id="drop-title" className="mt-3 text-xl leading-snug font-bold">
            {format(tw.dropQuestion, { course: confirming?.name ?? "" })}
          </h2>
          {confirming && (
            <p className="mt-1 text-sm text-muted">
              <Ltr>{confirming.code}</Ltr> · {qty(dict.common.units, "hours", confirming.hours)}
            </p>
          )}

          <div className="mt-5" aria-live="polite">
            {preview.status === "loading" && (
              <div className="space-y-3" aria-label={tw.loading}>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-16 w-2/3" />
                <Skeleton className="h-20 w-full" />
              </div>
            )}
            {preview.status === "error" && <p className="text-sm text-muted">{tw.noData}</p>}
            {preview.status === "ready" &&
              (preview.data ? (
                <DecisionCost
                  key={confirming?.id}
                  decision={preview.data}
                  locale={locale}
                  t={tw}
                  onDropInstead={dropInstead}
                  onAdd={addInstead}
                  notifyAdvisor={notifyAdvisor}
                  onNotifyAdvisorChange={setNotifyAdvisor}
                  disabled={busyId !== null}
                  units={dict.common.units}
                />
              ) : (
                <p className="text-sm text-muted">{tw.noData}</p>
              ))}
          </div>
        </div>

        {/* Always in view, however long the evidence above. Keeping the course is the main action: Enter never drops by accident */}
        <div className="sticky bottom-0 grid gap-1 border-t border-line bg-surface px-5 pt-3 pb-4 sm:flex sm:flex-row-reverse sm:justify-start sm:gap-2 sm:px-6 sm:py-3">
          <button type="button" className="btn-navy h-12 text-[0.95rem] sm:h-10 sm:text-sm" onClick={() => dialogRef.current?.close()} autoFocus>
            {tw.keepCourse}
          </button>
          <button type="button" className="btn-ghost h-10 text-bad hover:bg-bad-soft" onClick={confirmDrop}>
            {tw.dropAnyway}
          </button>
        </div>
      </dialog>
    </div>
  );
}

const SHADES = ["#2a5bd7", "#1e2f52", "#3563d6", "#28427e", "#2b4f9e", "#203a6e", "#3a5fb8"];

/**
 * The semester as a row of hour slots (one per credit hour up to the maximum): each registered
 * course is a block as wide as its hours, empty slots are dashed, the minimum is a line, and the
 * course being considered shows as a ghost where it would go. Clicking a block asks to drop it.
 */
function SemesterSlots({
  registered,
  maxHours,
  minHours,
  usedHours,
  preview,
  canEdit,
  busyId,
  onDrop,
  t,
  units,
}: {
  registered: RegisteredCourse[];
  maxHours: number;
  minHours: number;
  usedHours: number;
  preview: RegistrationCourse | null;
  canEdit: boolean;
  busyId: number | null;
  onDrop: (c: RegisteredCourse) => void;
  t: Dictionary["registration"];
  units: Units;
}) {
  const total = Math.max(maxHours, usedHours);
  const ghostFits = preview ? usedHours + preview.hours <= maxHours : false;
  const ghostSpan = preview ? Math.max(0, Math.min(preview.hours, total - usedHours)) : 0;
  // Where each block starts, and the first free slot after them.
  const starts = registered.map((_, i) => 1 + registered.slice(0, i).reduce((sum, c) => sum + c.hours, 0));
  const col = 1 + registered.reduce((sum, c) => sum + c.hours, 0);
  return (
    <>
      <div className="relative mt-5 grid h-16 gap-1 max-sm:h-14 max-sm:gap-[3px]" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {registered.map((course, i) => {
          const start = starts[i];
          return (
            <button
              key={course.id}
              type="button"
              onClick={() => onDrop(course)}
              disabled={!canEdit || busyId !== null}
              aria-label={`${t.drop} ${course.name}`}
              title={`${course.name} · ${qty(units, "hours", course.hours)}`}
              style={{ gridColumn: `${start} / span ${course.hours}`, background: SHADES[i % SHADES.length] }}
              className={clsx(
                "group relative flex min-w-0 animate-[dat-slot_550ms_cubic-bezier(0.2,0.8,0.2,1)_both] flex-col justify-between overflow-hidden rounded-md p-2 text-start text-white max-sm:p-1 transition-[filter,transform] duration-200 enabled:hover:-translate-y-0.5 enabled:hover:brightness-110 sm:px-2.5",
                course.record_id < 0 && "opacity-60",
              )}
            >
              <span dir="auto" className="truncate text-[12.5px] leading-tight font-semibold max-sm:hidden">
                {course.name}
              </span>
              {/* A phone gives an hour about 18px: no name fits, so the course number, centred (the name is in the label and the drop dialog). */}
              <span aria-hidden className="m-auto font-mono text-[11px] font-semibold sm:hidden" dir="ltr">
                {course.code.replace(/^[A-Z]+/, "")}
              </span>
              <span className="truncate font-mono text-[11px] font-medium max-sm:hidden">
                {course.hours} · <bdi>{course.code}</bdi>
              </span>
              {busyId === course.id ? (
                <Loader2 className="absolute end-1.5 top-1.5 size-3.5 animate-spin" aria-hidden />
              ) : (
                <X className="absolute end-1.5 top-1.5 size-3.5 opacity-0 transition-opacity group-enabled:group-hover:opacity-90" aria-hidden />
              )}
            </button>
          );
        })}
        {preview && ghostSpan > 0 && (
          <span
            aria-hidden
            style={{ gridColumn: `${col} / span ${ghostSpan}` }}
            className={clsx(
              "grid animate-[dat-fade_200ms_ease-out] place-items-center rounded-md border-2 border-dashed text-xs font-semibold",
              ghostFits ? "border-brand bg-brand/10 text-brand" : "border-bad bg-bad/10 text-bad",
            )}
          >
            {ghostFits ? format(t.becomes, { n: usedHours + preview.hours }) : t.wouldExceed}
          </span>
        )}
        {Array.from({ length: Math.max(0, total - (col - 1) - ghostSpan) }, (_, i) => (
          <span key={i} aria-hidden className="rounded-md border-[1.5px] border-dashed border-line-2" />
        ))}
        {/* the minimum load */}
        <span aria-hidden className="pointer-events-none absolute -inset-y-2 z-10 w-0.5 bg-fg/25" style={{ insetInlineStart: `calc(${(minHours / total) * 100}% - 1px)` }} />
      </div>
      <div className="mt-2 grid gap-1 font-mono text-[10px] text-muted max-sm:gap-[3px]" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={clsx("text-center", i + 1 === minHours && "font-semibold text-fg")}>
            {[1, Math.round(total / 3), minHours, total].includes(i + 1) ? i + 1 : ""}
          </span>
        ))}
      </div>
    </>
  );
}

/** Students like you who passed the course, out of 10. */
function PassDots({ pass }: { pass: number }) {
  return (
    <span className="flex gap-[3px]" dir="ltr" aria-hidden>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={clsx("size-[7px] rounded-[2px]", i < pass ? "bg-ok" : "bg-line")} />
      ))}
    </span>
  );
}
