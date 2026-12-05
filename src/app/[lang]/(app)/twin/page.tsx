import type { Metadata } from "next";
import { qty } from "@/i18n/plural";
import { Suspense } from "react";
import { ChevronDown, Database, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import { format, getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { getTwinMeta } from "@/lib/dal";
import { EmptyState, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui/primitives";
import { count, pct } from "@/components/twin/twin-format";
import type { TwinMeta, TwinScores } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).twin.method.title };
}

export default async function TwinMethodPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <>
      <PageHeader title={dict.twin.method.title} subtitle={dict.twin.method.subtitle} />
      <Suspense fallback={<PageSkeleton />}>
        <Method locale={locale} dict={dict} />
      </Suspense>
    </>
  );
}

async function Method({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.twin.method;
  const meta = await getTwinMeta();
  if (!meta) return <EmptyState icon={Database} title={t.notReady} />;

  const bt = meta.backtest;
  // Only show an out-of-time column when the data allowed a fair one; otherwise say why not.
  const tm = bt.temporal && bt.temporal.available !== false && bt.temporal.students_scored > 0 ? bt.temporal : null;
  const temporalBlocked = bt.temporal?.available === false;
  const rows: { label: string; key: "auc" | "brier" | "accuracy" | "precision" | "recall"; asPct: boolean }[] = [
    { label: t.auc, key: "auc", asPct: false },
    { label: t.brier, key: "brier", asPct: false },
    { label: t.accuracy, key: "accuracy", asPct: true },
    { label: t.precision, key: "precision", asPct: true },
    { label: t.recall, key: "recall", asPct: true },
  ];
  // Random hold-out, out-of-time test (when the data allows it), then the naive baseline.
  const columns: { head: string; scores?: Partial<TwinScores> | null; lead: boolean }[] = [
    { head: t.ours, scores: bt, lead: true },
    ...(tm ? [{ head: t.temporal, scores: tm, lead: true }] : []),
    { head: t.baseline, scores: bt.baseline, lead: false },
  ];
  const show = (v: number | null | undefined, asPct: boolean) => (v == null ? "—" : asPct ? pct(v) : v.toFixed(2));
  const ci = (range: [number, number] | null | undefined) => (range ? `${range[0].toFixed(3)}–${range[1].toFixed(3)}` : null);
  const updated = new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB", { dateStyle: "medium" }).format(
    new Date(meta.built_at),
  );

  const e = t.explainer;
  return (
    <div className="stagger space-y-6">
      <p className="flex gap-2.5 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-xs leading-5">
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warn" aria-hidden />
        <span>
          <b className="font-semibold text-warn">{t.syntheticTitle}: </b>
          {t.syntheticBody}
        </span>
      </p>

      {/* The idea in one picture: before the decision → the decision → two terms later */}
      <section className="bp p-5 sm:p-7" aria-labelledby="explainer-title">
        <h2 id="explainer-title" className="text-xl font-bold tracking-tight sm:text-2xl">
          {e.title} <span className="text-muted">{e.titleMuted}</span>
        </h2>
        <ol className="mt-6 grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-stretch">
          <Step n="01" label={e.before} big={count(meta.snapshots, locale)} unit={t.snapshotsLabel} body={format(e.beforeBody, { students: qty(dict.common.units, "students", meta.students) })} />
          <Flow />
          <Step n="02" label={e.decision} big={`≥ ${count(meta.min_cohort, locale)}`} unit={e.cohortUnit} body={e.decisionBody}>
            <span className="mt-3 flex gap-2 text-[11px] font-semibold">
              <span className="rounded bg-bad-soft px-2 py-0.5 text-bad">{e.dropped}</span>
              <span className="rounded bg-ok-soft px-2 py-0.5 text-ok">{e.kept}</span>
            </span>
          </Step>
          <Flow />
          <Step n="03" label={e.after} big={bt.auc != null ? `${Math.round(bt.auc * 100)}%` : "—"} unit={e.aucPlain} body={`${format(e.afterBody, { n: count(bt.students_scored, locale) })} ${bt.auc != null ? format(e.aucTechnical, { auc: bt.auc.toFixed(2) }) : ""}`}>
            {bt.auc != null && bt.baseline?.auc != null && (
              <span className="mt-3 block space-y-1.5 text-[11px]">
                <AucBar label={t.ours} value={bt.auc} strong />
                <AucBar label={t.baseline} value={bt.baseline.auc} />
              </span>
            )}
          </Step>
        </ol>
      </section>

      <ImpactSection meta={meta} locale={locale} dict={dict} />

      <section className="card">
        <SectionTitle>{t.calibrationTitle}</SectionTitle>
        <div className="p-5">
          <p className="text-sm text-muted">{t.calibrationBody}</p>
          <ul className="mt-4 space-y-3">
            {bt.calibration.map((bin) => (
              <li key={bin.range[0]} className="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-xs">
                <span className="text-muted" dir="ltr">
                  {pct(bin.range[0])}–{pct(bin.range[1])}
                </span>
                <div className="space-y-1">
                  <Bar label={t.predicted} value={bin.predicted} className="bg-brand/40" />
                  <Bar label={t.actual} value={bin.actual} className="bg-navy dark:bg-brand" />
                  <p className="text-muted">{format(t.cases, { n: count(bin.n, locale) })}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* For the curious (and the jury): every step and every score */}
      <details className="group card overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-semibold [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2.5">
            <span className="marker" aria-hidden />
            {e.technical}
          </span>
          <ChevronDown className="size-4 text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="grid gap-6 border-t border-line p-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold">{t.howTitle}</h3>
            <ol className="space-y-3">
              {t.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-[4px] bg-navy text-xs font-bold text-navy-fg dark:bg-brand dark:text-brand-fg">{i + 1}</span>
                  <span className="pt-0.5">{format(step, { min: meta.light_load_below, gap: meta.delayed_gap_hours })}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-muted">{format(t.minCohort, { n: meta.min_cohort })}</p>
            <p className="mt-1 text-xs text-muted">
              {count(meta.records, locale)} {t.recordsLabel} · {t.updated}: {updated}
            </p>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">{t.accuracyTitle}</h3>
            <p className="text-sm text-muted">{format(t.accuracyBody, { n: count(bt.students_scored, locale) })}</p>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th scope="col" className="py-2 text-start font-medium" />
                  {columns.map((c) => (
                    <th key={c.head} scope="col" className={c.lead ? "py-2 ps-2 text-end font-semibold text-brand" : "py-2 ps-2 text-end font-medium"}>
                      {c.head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.key}>
                    <th scope="row" className="py-2.5 text-start font-normal">{r.label}</th>
                    {columns.map((c) => (
                      <td key={c.head} className={c.lead ? "py-2.5 ps-2 text-end text-base font-bold" : "py-2.5 ps-2 text-end text-muted"}>
                        {show(c.scores?.[r.key], r.asPct)}
                        {r.key === "auc" && ci(c.scores?.auc_ci) && (
                          <span className="block text-[11px] font-normal text-muted" dir="ltr">
                            {ci(c.scores?.auc_ci)}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {tm && (
              <p className="mt-3 text-xs text-muted">
                {format(t.temporalHint, { train: tm.train_up_to_semester, test: tm.test_semester, n: count(tm.students_scored, locale) })}
              </p>
            )}
            {temporalBlocked && <p className="mt-3 rounded-md bg-surface-2 p-3 text-xs text-muted">{t.temporalUnavailable}</p>}
            <p className="mt-1.5 text-xs text-muted">{t.baselineHint}</p>
            <p className="mt-1.5 text-xs text-muted">{t.ciHint}</p>
            <p className="mt-1.5 text-xs text-muted">
              <b className="font-medium text-fg">AUC:</b> {t.aucHint}
            </p>
          </div>
        </div>
      </details>

      <section className="card">
        <SectionTitle>{t.limitsTitle}</SectionTitle>
        <ul className="space-y-2 p-5">
          {t.limits.map((limit) => (
            <li key={limit} className="flex gap-2.5 text-sm">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-[2px] bg-warn" aria-hidden />
              {limit}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** One step of the explainer: a figure label, the number that proves it, and one line. */
function Step({ n, label, big, unit, body, children }: { n: string; label: string; big: string; unit: string; body: string; children?: React.ReactNode }) {
  return (
    <li className="flex flex-col rounded-lg border border-line bg-surface p-4 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-brand/40">
      <span className="label-mono">
        {n} · {label}
      </span>
      <span className="mt-3 flex items-baseline gap-2">
        <b dir="ltr" className="text-3xl leading-none font-bold tracking-tight tabular-nums">{big}</b>
        <span className="text-xs text-muted">{unit}</span>
      </span>
      <span className="mt-2 text-sm leading-6 text-muted">{body}</span>
      {children}
    </li>
  );
}

/** The connector between steps: a dashed line that keeps flowing forward. */
function Flow() {
  return (
    <li aria-hidden className="flex items-center justify-center max-lg:h-6">
      <span className="block h-full w-[3px] animate-[dat-flow-y_0.9s_linear_infinite] bg-[repeating-linear-gradient(180deg,var(--brand)_0_5px,transparent_5px_10px)] bg-[length:3px_10px] opacity-70 lg:h-[3px] lg:w-12 lg:animate-[dat-flow-x_0.9s_linear_infinite] lg:bg-[repeating-linear-gradient(90deg,var(--brand)_0_5px,transparent_5px_10px)] lg:bg-[length:10px_3px] motion-reduce:animate-none" />
    </li>
  );
}

function AucBar({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  // AUC 0.5 is a coin toss: the bar starts there so the gap between the two reads honestly.
  const width = Math.max(3, ((value - 0.5) / 0.5) * 100);
  return (
    <span className="flex items-center gap-2">
      <span className="w-20 shrink-0 truncate text-muted">{label}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
        <span className={clsx("block h-full rounded-full ltr:origin-left rtl:origin-right animate-[dat-grow_1.2s_cubic-bezier(0.2,0.8,0.2,1)_both]", strong ? "bg-brand" : "bg-muted/50")} style={{ width: `${width}%` }} />
      </span>
      <span className={clsx("w-9 shrink-0 text-end font-mono", strong ? "font-semibold text-fg" : "text-muted")}>{value.toFixed(2)}</span>
    </span>
  );
}

function Bar({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-muted">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-surface-2" aria-hidden>
        <div className={`h-full rounded-sm ${className}`} style={{ width: `${Math.max(1, value * 100)}%` }} />
      </div>
      <span className="w-12 shrink-0 text-end font-medium" dir="ltr">
        {(value * 100).toFixed(1)}%
      </span>
    </div>
  );
}

/** The system's own effect, measured from real use: how often seeing the price of a drop was followed by not dropping. */
function ImpactSection({ meta, locale, dict }: { meta: TwinMeta; locale: Locale; dict: Dictionary }) {
  const t = dict.twin.method;
  const impact = meta.impact;
  return (
    <section className="card">
      <SectionTitle>{t.impactTitle}</SectionTitle>
      <div className="space-y-4 p-5">
        <p className="text-sm text-muted">{t.impactBody}</p>
        {!impact || impact.views === 0 ? (
          <p className="text-sm text-muted">{t.impactEmpty}</p>
        ) : (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md bg-surface-2 p-3">
                <dt className="text-xs text-muted">{t.impactViews}</dt>
                <dd className="mt-1 text-2xl font-bold">{count(impact.views, locale)}</dd>
              </div>
              <div className="rounded-md bg-surface-2 p-3">
                <dt className="text-xs text-muted">{t.impactKept}</dt>
                <dd className="mt-1 text-2xl font-bold">
                  {count(impact.kept, locale)}
                  {impact.kept_rate != null && <span className="ms-2 text-base font-medium text-ok">{pct(impact.kept_rate)}</span>}
                </dd>
              </div>
              <div className="rounded-md bg-surface-2 p-3">
                <dt className="text-xs text-muted">{t.impactAlerts}</dt>
                <dd className="mt-1 text-2xl font-bold">{count(impact.alerts, locale)}</dd>
                <dd className="text-xs text-muted">{format(t.impactContacted, { c: count(impact.alerts_contacted, locale) })}</dd>
              </div>
            </dl>
            {(["large", "medium", "small"] as const).map((level) => {
              const row = impact.by_impact[level];
              return row ? (
                <p key={level} className="text-xs text-muted">
                  {format(t.impactByLevel, { level: dict.twin.impact[level], k: count(row.kept, locale), v: count(row.views, locale) })}
                </p>
              ) : null;
            })}
          </>
        )}
        <p className="border-t border-line pt-3 text-xs text-muted">{t.impactNote}</p>
      </div>
    </section>
  );
}
