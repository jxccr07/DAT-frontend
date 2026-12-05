import type { Metadata } from "next";
import { qty, type Units } from "@/i18n/plural";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ArrowLeft, Mail, BookOpenCheck, CalendarDays, ChevronDown, Clock, Info, Sparkles, Sprout, TrendingDown, TrendingUp, Trophy } from "lucide-react";
import clsx from "clsx";
import { riyadhNow, toMinutes } from "@/lib/riyadh-time";
import { firstName } from "@/lib/format";
import { format, getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { getGrades, getMe, getPlan, getRegistration, getSchedule, getTwin, getTwinTimeline, requireRole } from "@/lib/dal";
import { TwinStatusCard } from "@/components/twin/status-card";
import { TimeMachine } from "@/components/twin/time-machine";
import { AVG_HOURS_PER_SEMESTER, MAX_GPA, gpaTone } from "@/lib/academic";
import { EmptyState, PageSkeleton, SectionTitle, type Tone } from "@/components/ui/primitives";
import { FormAlert } from "@/components/ui/form-alert";
import { CountUp } from "@/components/count-up";
import type { Grades } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.dashboard };
}

export default async function DashboardPage({ searchParams }: PageProps<"/[lang]/dashboard">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard locale={locale} dict={dict} searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({
  locale,
  dict,
  searchParams,
}: {
  locale: Locale;
  dict: Dictionary;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("student");
  const [me, grades, plan, schedule, registration, twin, timeline, query] = await Promise.all([
    getMe(),
    getGrades(),
    getPlan(),
    getSchedule(),
    getRegistration(),
    getTwin().catch(() => ({ ready: false })),
    getTwinTimeline().catch(() => null),
    searchParams,
  ]);
  const t = dict.dashboard;

  const planHours = plan?.summary.plan_hours ?? 0;
  const passedHours = plan?.summary.passed_hours ?? grades.summary.passed_hours;
  const remaining = Math.max(0, planHours - passedHours);
  const hasGrades = grades.terms.length > 0;
  // Which term "last term GPA" is: the current one has no grades yet, so name it rather than imply it.
  const lastGradedTerm = grades.terms.filter((term) => term.semester_gpa != null).at(-1)?.semester?.name ?? null;

  const failedNotRetaken = plan?.semesters.flatMap((s) => s.courses).filter((c) => c.status === "failed").length ?? 0;
  // When the standing card is shown it already covers failed courses and a light load; don't repeat them.
  const insights = buildInsights(grades, twin.ready ? 0 : failedNotRetaken, twin.ready ? 0 : registration.registered_hours, registration.limits.min_hours, t, dict.common.units);

  // The next lecture by the university's clock: one running now, later today, or the first on the next study day.
  const { weekday, minutes } = riyadhNow();
  const entries = schedule.schedule_entries;
  const todayLeft = entries
    .filter((e) => e.day_index === weekday && toMinutes(e.time.split(" - ")[1]) > minutes)
    .sort((a, b) => a.time.localeCompare(b.time))[0];
  const nextDay = [1, 2, 3, 4, 5, 6, 7].map((k) => (weekday + k) % 7).find((d) => entries.some((e) => e.day_index === d));
  const upcoming = todayLeft
    ? { entry: todayLeft, now: toMinutes(todayLeft.time.split(" - ")[0]) <= minutes, day: null }
    : nextDay != null && nextDay < dict.schedule.days.length
      ? { entry: entries.filter((e) => e.day_index === nextDay).sort((a, b) => a.time.localeCompare(b.time))[0], now: false, day: nextDay }
      : null;

  const meta = [me.academic_plan?.major, me.study_year ? `${t.yearLabel} ${me.study_year}` : null].filter(Boolean);

  return (
    <div className="stagger space-y-6">
      {query.welcome === "1" && <FormAlert tone="ok">{dict.auth.activated}</FormAlert>}

      {/* Greeting, and the one thing coming up next: no card, just a clear heading */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {schedule.semester?.name && <p className="label-mono">{schedule.semester.name}</p>}
          <h1 dir="auto" className="mt-1.5 text-3xl font-bold tracking-tight sm:text-4xl">
            <span className="font-normal text-muted">{t.welcome} </span>
            {firstName(me.full_name)}
          </h1>
          {meta.length > 0 && <p className="mt-1.5 text-sm text-muted">{meta.join(" · ")}</p>}
        </div>
        {upcoming && (
          <Link
            href={`/${locale}/schedule`}
            className="group flex min-w-0 items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5 transition-colors duration-200 hover:border-line-2 sm:max-w-sm"
          >
            <span className={clsx("relative grid size-9 shrink-0 place-items-center rounded-full", upcoming.now ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand")}>
              <Clock className="size-4" aria-hidden />
              {upcoming.now && <span className="absolute -end-0.5 -top-0.5 size-2.5 animate-pulse rounded-full bg-ok ring-2 ring-surface" aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] text-muted">
                {upcoming.now ? t.nowLecture : upcoming.day === null ? t.nextLecture : format(t.nextLectureOn, { day: dict.schedule.days[upcoming.day] })}
              </span>
              <span dir="auto" className="block truncate text-sm font-semibold">
                {upcoming.entry.name}
              </span>
            </span>
            <span className="shrink-0 border-s border-line ps-3 text-end text-xs">
              <bdi className="block text-sm font-bold tabular-nums">{upcoming.entry.time.split(" - ")[0]}</bdi>
              <span className="text-muted" dir="ltr">
                {upcoming.entry.room_code}
              </span>
            </span>
          </Link>
        )}
        {/* The standing card has its own "go register" step; without it, offer one here. */}
        {!twin.ready && (
          <Link href={`/${locale}/registration`} className="btn-navy self-start rounded-full sm:self-auto">
            {t.registerNow}
          </Link>
        )}
      </header>

      {me.unread_messages > 0 && (
        <Link
          href={`/${locale}/messages`}
          className="lift flex items-center gap-3 rounded-xl border border-brand/40 bg-brand-soft p-4"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-brand-fg">
            <Mail className="size-5" aria-hidden />
          </span>
          <span className="flex-1 font-semibold">{dict.messages.newFromAdvisor}</span>
          <span className="text-sm font-medium text-brand">{dict.messages.open}</span>
        </Link>
      )}

      <TwinStatusCard status={twin} locale={locale} t={dict.twin} units={dict.common.units} />

      {/* The four figures, blueprint style: one ruled strip, a mono label per cell, numbers that count up */}
      <ul className="bp grid grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
        {(
          [
            { icon: Trophy, tone: gpaTone(grades.summary.cumulative_gpa), label: t.cumulativeGpa, value: grades.summary.cumulative_gpa, decimals: 2, hint: `${t.outOf} ${MAX_GPA.toFixed(2)}`, href: "grades", meter: grades.summary.cumulative_gpa != null ? grades.summary.cumulative_gpa / MAX_GPA : null },
            { icon: TrendingUp, tone: "info", label: t.semesterGpa, value: grades.summary.current_gpa, decimals: 2, hint: lastGradedTerm, href: "grades", meter: grades.summary.current_gpa != null ? grades.summary.current_gpa / MAX_GPA : null },
            { icon: BookOpenCheck, tone: "ok", label: t.passedHours, value: passedHours, decimals: 0, hint: planHours ? (remaining > 0 ? format(t.hoursHint, { plan: planHours, s: qty(dict.common.units, "terms", Math.ceil(remaining / AVG_HOURS_PER_SEMESTER)) }) : t.graduated) : null, href: "plan", meter: planHours ? passedHours / planHours : null },
            { icon: CalendarDays, tone: "warn", label: t.currentCourses, value: schedule.summary.courses_count, decimals: 0, hint: qty(dict.common.units, "hours", schedule.summary.total_hours), href: "schedule", meter: null },
          ] as const
        ).map(({ icon: Icon, tone, label, value, decimals, hint, href, meter }, i) => (
          <li key={label} className="contents">
          <Link
            href={`/${locale}/${href}`}
            className={clsx(
              "group relative flex flex-col gap-2 p-4 transition-colors duration-300 hover:bg-brand-soft/40 sm:p-5",
              i % 2 === 1 && "border-s border-line",
              i >= 2 && "max-lg:border-t max-lg:border-line",
              i === 2 && "lg:border-s lg:border-line",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="label-mono truncate">
                {String(i + 1).padStart(2, "0")} · {label}
              </span>
              <span className={clsx("grid size-7 shrink-0 place-items-center rounded-md", tileTone[tone])}>
                <Icon className="size-3.5" aria-hidden />
              </span>
            </span>
            <span className="block text-3xl leading-none font-bold tracking-tight tabular-nums sm:text-[2.1rem]">
              {value == null ? "—" : <CountUp value={value} decimals={decimals} />}
            </span>
            {meter != null ? (
              <span className="h-1 overflow-hidden rounded-full bg-line" aria-hidden>
                <span className="block h-full ltr:origin-left rtl:origin-right animate-[dat-grow_1.2s_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-full bg-brand" style={{ width: `${Math.min(100, Math.max(2, meter * 100))}%` }} />
              </span>
            ) : (
              <span className="h-1" aria-hidden />
            )}
            {hint && <span className="text-[11px] text-muted">{hint}</span>}
          </Link>
          </li>
        ))}
      </ul>

      {/* What if? The time machine, opened on request */}
      {timeline && timeline.remaining_hours > 0 && (
        <details className="group">
          <summary className="card lift flex cursor-pointer list-none items-center gap-3 p-4 hover:border-brand/40 [&::-webkit-details-marker]:hidden">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{t.whatIfTitle}</span>
              <span className="text-xs text-muted">{t.whatIfHint}</span>
            </span>
            <ChevronDown className="size-4 text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-3 animate-[dat-rise_250ms_ease-out]">
            <TimeMachine data={timeline} t={dict.twin} units={dict.common.units} startLoad={"projection" in twin ? twin.projection?.assumed_load : null} />
          </div>
        </details>
      )}

      <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        {/* GPA by term, with the one insight worth saying about it */}
        <section className="card lg:col-span-3">
          <SectionTitle>{t.gpaTrend}</SectionTitle>
          {hasGrades ? (
            <>
              <GpaTrend grades={grades} />
              {insights.filter((i) => i.tone !== "neutral").map((insight) => (
                <p key={insight.text} className={clsx("mx-5 mb-5 flex items-start gap-2.5 rounded-lg p-3 text-sm", insightTone[insight.tone])}>
                  <insight.icon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="text-fg">
                    {insight.text}
                    {insight.href && (
                      <>
                        {" "}
                        <Link href={`/${locale}/${insight.href}`} className="font-semibold text-brand hover:underline">
                          {insight.cta}
                        </Link>
                      </>
                    )}
                  </span>
                </p>
              ))}
            </>
          ) : (
            <EmptyState icon={Sprout} title={t.newStudentTitle} body={t.newStudentBody} />
          )}
        </section>

        <section className="card lg:col-span-2">
          <SectionTitle
            action={
              <Link href={`/${locale}/schedule`} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
                {t.viewSchedule}
                <ArrowLeft className="size-4 ltr:rotate-180" aria-hidden />
              </Link>
            }
          >
            {t.thisSemester}
          </SectionTitle>
          {registration.registered.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={t.noCurrent}
              action={
                <Link href={`/${locale}/registration`} className="btn-navy">
                  {t.registerNow}
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {registration.registered.map((course) => (
                <li key={course.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="h-7 w-1 shrink-0 rounded-full bg-brand" aria-hidden />
                  <span dir="auto" className="min-w-0 flex-1 truncate text-sm font-medium">
                    {course.name}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{qty(dict.common.units, "hours", course.hours)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

const tileTone = { ok: "bg-ok-soft text-ok", brand: "bg-brand-soft text-brand", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", info: "bg-info-soft text-info", neutral: "bg-surface-2 text-muted" } as const;
const insightTone: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  brand: "bg-brand-soft text-brand",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
  neutral: "bg-surface-2 text-muted",
};

function buildInsights(grades: Grades, failedNotRetaken: number, registeredHours: number, minHours: number, t: Dictionary["dashboard"], units: Units) {
  const list: { text: string; tone: Tone; icon: typeof Info; href?: string; cta?: string }[] = [];
  const gpas = grades.terms.map((term) => term.semester_gpa).filter((g): g is number => g != null);

  if (failedNotRetaken > 0) list.push({ text: format(t.insight.retake, { n: failedNotRetaken }), tone: "bad", icon: AlertTriangle });

  if (registeredHours > 0 && registeredHours < minHours)
    list.push({ text: format(t.insight.lowLoad, { h: qty(units, "hours", registeredHours), min: qty(units, "hours", minHours) }), tone: "warn", icon: AlertTriangle });

  if (gpas.length >= 2) {
    const delta = gpas[gpas.length - 1] - gpas[gpas.length - 2];
    if (delta >= 0.05) list.push({ text: format(t.insight.gpaUp, { d: delta.toFixed(2) }), tone: "ok", icon: TrendingUp });
    if (delta <= -0.05)
      list.push({ text: format(t.insight.gpaDown, { d: Math.abs(delta).toFixed(2) }), tone: "warn", icon: TrendingDown, href: "grades", cta: t.openSimulator });
  }

  if ((grades.summary.cumulative_gpa ?? 0) >= 3.5) list.push({ text: t.insight.honors, tone: "ok", icon: Trophy });

  if (list.length === 0) list.push({ text: t.insight.onTrack, tone: "neutral", icon: Info });
  return list;
}

/** Term GPA as a simple ruled bar chart on the 0–4 scale. */
function GpaTrend({ grades }: { grades: Grades }) {
  const terms = grades.terms.filter((term) => term.semester_gpa != null);
  return (
    // Many terms (a late-stage student) scroll inside the card instead of widening the whole page on a phone.
    <div className="overflow-x-auto p-5">
      <div style={{ minWidth: `${terms.length * 2.5 + 1.75}rem` }}>
      <div className="relative flex h-44 items-end gap-2 border-b border-line ps-7 sm:gap-6" role="list">
        {/* reference lines with their values (the y-axis) */}
        {[1, 2, 3, 4].map((v) => (
          <span key={v} className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(v / MAX_GPA) * 100}%` }} aria-hidden>
            <span className="absolute -top-2 start-0 bg-surface pe-1 text-[10px] leading-none text-muted">{v.toFixed(1)}</span>
          </span>
        ))}
        {terms.map((term, i) => {
          const gpa = term.semester_gpa ?? 0;
          return (
            <div key={term.semester?.id ?? i} role="listitem" aria-label={`${term.semester?.name}: ${gpa.toFixed(2)}`} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              <span className="mb-1 text-[11px] font-semibold sm:text-xs">{gpa.toFixed(2)}</span>
              <div className={`w-full max-w-11 rounded-t-sm ${i === terms.length - 1 ? "bg-brand" : "bg-brand/30"}`} style={{ height: `${Math.max(3, (gpa / MAX_GPA) * 100)}%` }} />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 ps-7 sm:gap-6" aria-hidden>
        {terms.map((term, i) => (
          <span key={term.semester?.id ?? i} className="flex-1 truncate text-center text-[11px] text-muted" title={term.semester?.name}>
            <bdi>
              {term.semester?.academic_year} · {term.semester?.semester === "first" ? 1 : term.semester?.semester === "second" ? 2 : "S"}
            </bdi>
          </span>
        ))}
      </div>
      </div>
    </div>
  );
}
