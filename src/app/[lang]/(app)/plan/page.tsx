import type { Metadata } from "next";
import { qty } from "@/i18n/plural";
import { Suspense } from "react";
import { Check, ChevronDown, FileQuestion, FlaskConical } from "lucide-react";
import clsx from "clsx";
import { getDictionary, getLocale, type Dictionary } from "@/i18n";
import { getPlan, requireRole } from "@/lib/dal";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui/primitives";
import type { CourseStatus } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.plan };
}

export default async function PlanPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanView dict={dict} />
    </Suspense>
  );
}

/** One colour per course status, used for the chip, the card edge and the legend. */
const statusStyle: Record<CourseStatus, { chip: string; edge: string; dot: string }> = {
  passed: { chip: "bg-ok-soft text-ok", edge: "border-s-ok", dot: "bg-ok" },
  current_course: { chip: "bg-info-soft text-info", edge: "border-s-info", dot: "bg-info" },
  failed: { chip: "bg-bad-soft text-bad", edge: "border-s-bad", dot: "bg-bad" },
  deleted_course: { chip: "bg-surface-2 text-muted", edge: "border-s-line", dot: "bg-muted/50" },
  not_studied: { chip: "bg-surface-2 text-muted", edge: "border-s-line", dot: "bg-line" },
};

async function PlanView({ dict }: { dict: Dictionary }) {
  await requireRole("student");
  const plan = await getPlan();
  const t = dict.plan;
  const units = dict.common.units;

  if (!plan) {
    return (
      <>
        <PageHeader title={t.title} />
        <div className="card">
          <EmptyState icon={FileQuestion} title={dict.common.noData} />
        </div>
      </>
    );
  }

  const { summary } = plan;
  const percent = summary.plan_hours ? Math.round((summary.passed_hours / summary.plan_hours) * 100) : 0;
  // Open the first level that isn't finished.
  const firstOpen = plan.semesters.find((s) => !s.is_completed)?.number;
  const allCourses = plan.semesters.flatMap((s) => s.courses);
  const counts = (Object.keys(t.status) as CourseStatus[]).map((key) => ({ key, n: allCourses.filter((c) => c.status === key).length }));

  return (
    <>
      <PageHeader title={t.title} subtitle={`${plan.plan.name} · ${plan.plan.college}`} />

      {/* Progress at a glance */}
      <section className="bp mb-6 grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
        <div
          className="mx-auto grid size-32 place-items-center rounded-full sm:mx-0"
          style={{ background: `conic-gradient(var(--ok) ${percent}%, var(--surface-2) 0)` }}
          role="img"
          aria-label={`${t.progress}: ${percent}%`}
        >
          <div className="grid size-[6.4rem] place-items-center rounded-full bg-surface text-center">
            <div>
              <p className="text-3xl leading-none font-bold text-ok tabular-nums">{percent}%</p>
              <p className="mt-1 text-[11px] text-muted">{t.progress}</p>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { value: summary.passed_hours, label: t.hoursDone },
              { value: summary.passed_courses_count, label: t.coursesDone },
              { value: Math.max(0, summary.plan_hours - summary.passed_hours), label: t.hoursLeft },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-surface-2 px-2 py-2.5">
                <p className="text-xl leading-none font-bold tabular-nums">{item.value}</p>
                <p className="mt-1 text-[11px] text-muted">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
            {counts.map(({ key, n }) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span className={clsx("size-2.5 rounded-full", statusStyle[key].dot)} aria-hidden />
                {t.status[key]} <b className="font-semibold text-fg">{n}</b>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* The levels as a path from first to last */}
      <ol className="relative space-y-3 before:absolute before:inset-y-5 before:start-5 before:w-0.5 before:bg-line sm:before:start-[1.35rem]">
        {plan.semesters.map((level) => {
          const passed = level.courses.filter((c) => c.is_passed).length;
          const share = level.courses.length ? (passed / level.courses.length) * 100 : 0;
          const current = level.number === firstOpen;
          return (
            <li key={level.number} className="relative flex gap-3 sm:gap-4">
              <span
                className={clsx(
                  "relative z-10 mt-3.5 grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ring-4 ring-bg sm:size-11",
                  level.is_completed ? "bg-ok text-white dark:text-bg" : current ? "bg-brand text-brand-fg" : "bg-surface-2 text-muted",
                )}
                aria-hidden
              >
                {level.is_completed ? <Check className="size-5" /> : level.number}
              </span>

              <details open={current} className={clsx("card group min-w-0 flex-1 overflow-hidden transition-colors duration-300", current && "border-brand/40")}>
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold">
                      {dict.common.level} {level.number}
                      {level.is_completed && <span className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] font-semibold text-ok">{t.levelDone}</span>}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                        <span className={clsx("block h-full rounded-full", level.is_completed ? "bg-ok" : "bg-brand")} style={{ width: `${share}%` }} />
                      </span>
                      <span className="shrink-0 text-xs text-muted tabular-nums">
                        {passed}/{level.courses.length} · {qty(units, "hours", level.hours)}
                      </span>
                    </div>
                  </div>
                  <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
                </summary>

                <ul className="grid gap-2 border-t border-line p-3 sm:grid-cols-2 sm:p-4">
                  {level.courses.map((course) => (
                    <li key={course.id} className={clsx("rounded-lg border border-s-4 border-line bg-surface p-3", statusStyle[course.status].edge)}>
                      <div className="flex items-start justify-between gap-2">
                        <p dir="auto" className="text-sm leading-snug font-medium">
                          {course.name}
                        </p>
                        <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", statusStyle[course.status].chip)}>
                          {t.status[course.status]}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        <span dir="ltr" className="rounded bg-surface-2 px-1.5 font-medium">
                          {course.code}
                        </span>
                        {qty(units, "hours", course.hours)}
                        {course.has_lab && <FlaskConical className="size-3.5 text-warn" aria-label={dict.registration.hasLab} />}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ol>
    </>
  );
}
