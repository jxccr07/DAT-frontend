import Link from "next/link";
import { ArrowLeft, CircleCheck, Info, Sprout, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import { format, type Dictionary, type Locale } from "@/i18n/types";
import { qty, type Units } from "@/i18n/plural";
import type { TwinReason, TwinStatus } from "@/lib/types";
import { pct, per100 } from "./twin-format";

type Standing = Dictionary["advisor"]["standing"];
type Props = {
  status: TwinStatus;
  locale: Locale;
  t: Dictionary["twin"];
  units: Units;
  /** When an advisor views a student: third-person wording and no "go register" button. */
  standing?: Standing;
};

/** "Where you stand": distance from plan, projected terms, how similar students fared, why, and one next step. */
export function TwinStatusCard({ status, locale, t: twin, units, standing }: Props) {
  const t = { ...twin, ...standing };
  const forAdvisor = standing !== undefined;
  const p = status.profile;
  if (!status.ready || !p) return null;

  const onTrack = p.lane === "on";
  const delayed = status.cohort?.delayed ?? null;
  const tone = onTrack ? "ok" : delayed != null && delayed >= 0.5 ? "bad" : "warn";
  const projection = status.projection;
  const reasons = status.reasons ?? [];

  const percent = Math.round((p.passed_hours / Math.max(p.plan_hours, 1)) * 100);
  const toneText = { ok: "text-ok", warn: "text-warn", bad: "text-bad" }[tone];
  const toneBg = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" }[tone];
  const toneSoft = { ok: "bg-ok-soft", warn: "bg-warn-soft", bad: "bg-bad-soft" }[tone];
  const Icon = onTrack ? CircleCheck : TriangleAlert;
  // Where the plan expected the student to be by now (passed + the gap), on the same bar.
  const expected = Math.min(100, Math.round(((p.passed_hours + Math.max(0, p.gap_hours)) / Math.max(p.plan_hours, 1)) * 100));

  return (
    <section className="card overflow-hidden" aria-labelledby="twin-status">
      <div className="p-5 sm:p-6">
        <p className="label-mono flex items-center gap-2">
          <span className={clsx("size-1.5 rounded-full", toneBg)} aria-hidden />
          {t.statusTitle}
        </p>

        <div className="mt-3 flex items-start gap-3">
          <span className={clsx("grid size-11 shrink-0 place-items-center rounded-full", toneSoft, toneText)}>
            <Icon className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="twin-status" className={clsx("text-xl leading-8 font-bold sm:text-2xl", onTrack ? "text-fg" : toneText)}>
              {onTrack ? t.onTrack : format(t.behindBy, { h: qty(units, "hours", p.gap_hours) })}
            </h2>
            {projection && (
              <p className="mt-0.5 text-sm leading-6 text-muted">
                {projection.delay_terms > 0
                  ? format(t.projection, {
                      load: qty(units, "hours", projection.assumed_load),
                      n: qty(units, "terms", projection.terms_needed),
                      p: qty(units, "terms", projection.plan_terms_left),
                    })
                  : format(t.projectionOnTime, { load: qty(units, "hours", projection.assumed_load) })}
              </p>
            )}
          </div>
        </div>

        {/* The plan as one bar: what's passed, and (when behind) where the plan expected you to be */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-muted">{format(t.passedOf, { a: qty(units, "hours", p.passed_hours), b: qty(units, "hours", p.plan_hours) })}</span>
            <span className={clsx("font-semibold tabular-nums", toneText)} dir="ltr">
              {percent}%
            </span>
          </div>
          <div className="relative mt-2 h-2.5 rounded-full bg-surface-2" role="img" aria-label={`${percent}%`}>
            {!onTrack && expected > percent && (
              <span className="absolute inset-y-0 start-0 rounded-full border border-dashed border-line-2" style={{ width: `${expected}%` }} aria-hidden />
            )}
            <span className={clsx("absolute inset-y-0 start-0 origin-[right] animate-[dat-grow_900ms_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-full ltr:origin-left", toneBg)} style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      <div className="grid border-t border-line sm:grid-cols-2 [&>*]:p-5 sm:[&>*]:p-6">
        {status.cohort && (
          <div className="border-line max-sm:border-b sm:border-e">
            <p className="flex items-baseline gap-1.5">
              <span className={clsx("font-bold tracking-tight tabular-nums", status.cohort.delayed * 100 < 0.5 || status.cohort.delayed * 100 > 99.5 ? "text-2xl" : "text-4xl", toneText)}>
                {per100(status.cohort.delayed, twin)}
              </span>
            </p>
            <p className="mt-1 text-sm leading-6">{twin.outlookOf100}</p>
            <p className="mt-0.5 text-xs text-muted">{format(twin.outlookBase, { n: qty(units, "students", status.cohort.n) })}</p>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {status.action && (
            <div>
              <p className="label-mono">{t.nextStep}</p>
              <p className="mt-1.5 flex items-center gap-2 text-base font-semibold">
                <ArrowLeft className="size-4 shrink-0 text-brand ltr:rotate-180" aria-hidden />
                {t.action[status.action]}
              </p>
              {!forAdvisor && status.action !== "keep_going" && (
                <Link href={`/${locale}/registration`} className="btn-navy mt-3 h-10 rounded-full px-4 text-sm">
                  {t.goRegister}
                  <ArrowLeft className="size-4 ltr:rotate-180" aria-hidden />
                </Link>
              )}
            </div>
          )}
          <Link href={`/${locale}/twin`} className="mt-auto flex w-fit items-center gap-1.5 text-xs font-medium text-brand underline-offset-2 hover:underline">
            <Info className="size-3.5" aria-hidden />
            {t.how}
          </Link>
        </div>
      </div>

      {/* Behind the plan: why, and what worked for students in the same position */}
      {(reasons.length > 0 || (!onTrack && status.cohort && status.cohort.what_worked.length > 0)) && (
        <div className="grid gap-4 border-t border-line p-5 sm:p-6 lg:grid-cols-2">
          {reasons.length > 0 && (
            <div>
              <h3 className="label-mono">{t.reasonsTitle}</h3>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {reasons.map((reason) => (
                  <li key={reason.code} className="rounded-full bg-bad-soft px-2.5 py-1 text-xs font-medium text-bad">
                    {reasonText(reason, t, units)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!onTrack && status.cohort && status.cohort.what_worked.length > 0 && (
            <div className="rounded-lg bg-ok-soft p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold text-ok">
                <Sprout className="size-4 shrink-0" aria-hidden />
                {twin.whatWorkedTitle}
              </p>
              <p className="mt-1 text-xs text-fg/75">{format(twin.whatWorkedIntro, { n: qty(units, "students", status.cohort.what_worked[0].n_on_time) })}</p>
              <ul className="mt-1.5 space-y-1 text-fg/85">
                {status.cohort.what_worked.map((w) => (
                  <li key={w.code} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ok" aria-hidden />
                    {format(twin.worked[w.code], { a: pct(w.on_time), b: pct(w.delayed) })}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function reasonText(reason: TwinReason, t: Pick<Dictionary["twin"], "reason">, units: Units) {
  switch (reason.code) {
    case "behind_plan":
      return format(t.reason.behind_plan, { hours: qty(units, "hours", reason.hours) });
    case "failed_pending":
      return format(t.reason.failed_pending, { count: reason.count });
    case "light_load":
      return format(t.reason.light_load, { hours: qty(units, "hours", reason.hours), min: qty(units, "hours", reason.min) });
    case "low_gpa":
      return format(t.reason.low_gpa, { gpa: reason.gpa.toFixed(2) });
  }
}
