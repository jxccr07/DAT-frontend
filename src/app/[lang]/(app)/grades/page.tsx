import type { Metadata } from "next";
import { qty } from "@/i18n/plural";
import { Suspense } from "react";
import { BookOpenCheck, ClipboardX, Hash } from "lucide-react";
import clsx from "clsx";
import { getDictionary, getLocale, type Dictionary } from "@/i18n";
import { getGrades, getRegistration, getTwin, requireRole } from "@/lib/dal";
import { MAX_GPA, formatGpa, gpaTone, gpaTotals } from "@/lib/academic";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui/primitives";
import { GpaSimulator } from "./gpa-simulator";
import { PrintButton } from "./print-button";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.grades };
}

export default async function GradesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <>
      <PageHeader title={dict.grades.title} actions={<PrintButton label={dict.grades.print} />} />
      <Suspense fallback={<PageSkeleton />}>
        <GradesView dict={dict} />
      </Suspense>
    </>
  );
}

const toneText = { ok: "text-ok", brand: "text-brand", warn: "text-warn", bad: "text-bad", neutral: "text-muted" } as const;
const toneVar = { ok: "var(--ok)", brand: "var(--brand)", warn: "var(--warn)", bad: "var(--bad)", neutral: "var(--muted)" } as const;
const toneSoft = { ok: "bg-ok-soft text-ok", brand: "bg-brand-soft text-brand", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", neutral: "bg-surface-2 text-muted" } as const;

/** Colour of a letter grade: A green, B blue, C amber, D and F red (a failed course is always red). */
function letterTone(letter: string, failed: boolean) {
  if (failed || letter.startsWith("F") || letter.startsWith("D")) return "bad" as const;
  if (letter.startsWith("A")) return "ok" as const;
  if (letter.startsWith("B")) return "brand" as const;
  return "warn" as const;
}

async function GradesView({ dict }: { dict: Dictionary }) {
  await requireRole("student");
  const [grades, registration, twin] = await Promise.all([getGrades(), getRegistration(), getTwin().catch(() => null)]);
  const t = dict.grades;
  const units = dict.common.units;
  const totals = gpaTotals(grades);
  const terms = [...grades.terms].reverse(); // newest first
  const gpa = grades.summary.cumulative_gpa;
  const tone = gpaTone(gpa);
  const trend = grades.terms.filter((term) => term.semester_gpa != null);

  return (
    <div className="stagger space-y-6">
      {/* GPA at a glance: the ring, the trend across terms, and the two counts */}
      <section className="bp grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
        <div className="flex items-center gap-4">
          <div
            className="grid size-28 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(${toneVar[tone]} ${((gpa ?? 0) / MAX_GPA) * 100}%, var(--surface-2) 0)` }}
            role="img"
            aria-label={`${dict.dashboard.cumulativeGpa}: ${formatGpa(gpa)} ${t.outOf}`}
          >
            <div className="grid size-[5.6rem] place-items-center rounded-full bg-surface text-center">
              <div>
                <p className={clsx("text-3xl leading-none font-bold tabular-nums", toneText[tone])}>{formatGpa(gpa)}</p>
                <p className="mt-1 text-[10px] text-muted">{t.outOf}</p>
              </div>
            </div>
          </div>
          <div className="space-y-2 sm:hidden">
            <Count icon={BookOpenCheck} label={t.passedHoursLabel} value={grades.summary.passed_hours} tone="ok" />
            <Count icon={Hash} label={t.coursesCount} value={grades.summary.courses_count} tone="brand" />
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          <p className="text-sm font-semibold">{dict.dashboard.cumulativeGpa}</p>
          {trend.length > 1 && (
            <div>
              <p className="mb-1.5 text-xs text-muted">{t.trend}</p>
              <div className="flex h-16 items-end gap-1.5" role="list">
                {trend.map((term, i) => {
                  const v = term.semester_gpa ?? 0;
                  return (
                    <div
                      key={term.semester?.id ?? i}
                      role="listitem"
                      aria-label={`${term.semester?.name}: ${formatGpa(v)}`}
                      title={`${term.semester?.name}: ${formatGpa(v)}`}
                      className={clsx("min-w-0 max-w-10 flex-1 rounded-t-sm transition-[height] duration-500", i === trend.length - 1 ? "bg-brand" : "bg-brand/25")}
                      style={{ height: `${Math.max(6, (v / MAX_GPA) * 100)}%` }}
                    />
                  );
                })}
              </div>
            </div>
          )}
          <div className="hidden gap-3 sm:flex">
            <Count icon={BookOpenCheck} label={t.passedHoursLabel} value={grades.summary.passed_hours} tone="ok" />
            <Count icon={Hash} label={t.coursesCount} value={grades.summary.courses_count} tone="brand" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          {terms.length === 0 && (
            <div className="card">
              <EmptyState icon={ClipboardX} title={t.empty} />
            </div>
          )}
          {terms.map((term, i) => {
            const termTone = gpaTone(term.semester_gpa);
            return (
              <section key={term.semester?.id ?? i} className="card overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
                  <h2 className="flex items-center gap-2.5 font-semibold">
                    <span className="marker" aria-hidden />
                    {term.semester?.name}
                  </h2>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted">{qty(units, "hours", term.hours)}</span>
                    <span className={clsx("rounded-full px-2.5 py-1 font-semibold", toneSoft[termTone])}>
                      {t.termGpa} {formatGpa(term.semester_gpa)}
                    </span>
                  </div>
                </header>

                {/* Column titles on wider screens */}
                <div className="hidden grid-cols-[1fr_4.5rem_4.5rem_4.5rem_3.5rem] gap-2 bg-surface-2/60 px-5 py-2 text-[11px] font-medium text-muted sm:grid">
                  <span>{t.course}</span>
                  <span className="text-center">{t.hours}</span>
                  <span className="text-center">{t.grade}</span>
                  <span className="text-center">{t.points}</span>
                  <span className="text-center">{t.letter}</span>
                </div>
                <ul className="divide-y divide-line">
                  {term.courses.map((row) => {
                    const lt = letterTone(row.letter, row.status === "failed");
                    return (
                      <li key={row.id} className="grid grid-cols-[1fr_auto] items-center gap-2 px-4 py-3 transition-colors duration-200 hover:bg-surface-2/50 sm:grid-cols-[1fr_4.5rem_4.5rem_4.5rem_3.5rem] sm:px-5">
                        <div className="min-w-0">
                          <p dir="auto" className="truncate text-sm font-medium">
                            {row.course?.name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            <span dir="ltr">{row.course?.code}</span>
                            <span className="sm:hidden">
                              {" · "}
                              {qty(units, "hours", row.course?.hours ?? 0)} · {row.grade.toFixed(0)}
                            </span>
                          </p>
                        </div>
                        <span className="hidden text-center text-sm sm:block">{row.course?.hours}</span>
                        <span className="hidden text-center text-sm tabular-nums sm:block">{row.grade.toFixed(0)}</span>
                        <span className="hidden text-center font-mono text-sm sm:block">{row.points.toFixed(2)}</span>
                        <span className={clsx("mx-auto grid size-10 place-items-center rounded-full text-sm font-bold", toneSoft[lt])}>
                          <bdi dir="ltr">{row.letter}</bdi>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <aside className="no-print xl:sticky xl:top-20 xl:self-start">
          <GpaSimulator
            totals={totals}
            currentGpa={grades.summary.cumulative_gpa}
            courses={registration.registered.map((c) => ({ id: c.id, name: c.name, code: c.code, hours: c.hours }))}
            dict={{ grades: t, common: dict.common, twin: dict.twin }}
            failImpact={twin?.fail_impact ?? null}
          />
        </aside>
      </div>
    </div>
  );
}

function Count({ icon: Icon, label, value, tone }: { icon: typeof Hash; label: string; value: number; tone: "ok" | "brand" }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-surface-2 px-3 py-2">
      <span className={clsx("grid size-8 place-items-center rounded-full", toneSoft[tone])}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div>
        <p className="text-lg leading-none font-bold tabular-nums">{value}</p>
        <p className="mt-0.5 text-[11px] text-muted">{label}</p>
      </div>
    </div>
  );
}
