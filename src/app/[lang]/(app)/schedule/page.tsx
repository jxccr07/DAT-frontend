import type { Metadata } from "next";
import { Suspense } from "react";
import { BookOpen, CalendarDays, CalendarX2, Clock } from "lucide-react";
import clsx from "clsx";
import { CountUp } from "@/components/count-up";
import { format, getDictionary, getLocale, type Dictionary } from "@/i18n";
import { getSchedule, requireRole } from "@/lib/dal";
import { riyadhNow, toMinutes } from "@/lib/riyadh-time";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui/primitives";
import { DayTabs } from "@/components/schedule/day-tabs";
import { LectureCard } from "@/components/schedule/lecture-card";
import type { ScheduleEntry } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.schedule };
}

export default async function SchedulePage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <>
      <PageHeader title={dict.schedule.title} subtitle={dict.schedule.subtitle} />
      <Suspense fallback={<PageSkeleton />}>
        <ScheduleView dict={dict} />
      </Suspense>
    </>
  );
}

const TIME_SLOTS = ["08:00 - 09:50", "10:00 - 11:50", "12:00 - 13:50", "14:00 - 15:50"];

async function ScheduleView({ dict }: { dict: Dictionary }) {
  await requireRole("student");
  const schedule = await getSchedule();
  const t = dict.schedule;
  const entries = schedule.schedule_entries;
  // Sunday = 0 in both JS and the university week; read in Riyadh time, not the server's.
  const { weekday: today, minutes: now } = riyadhNow();

  if (entries.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={CalendarX2} title={t.empty} />
      </div>
    );
  }

  const at = (day: number, time: string) => entries.find((e) => e.day_index === day && e.time === time);
  const byTime = (a: ScheduleEntry, b: ScheduleEntry) => a.time.localeCompare(b.time);
  const todays = entries.filter((e) => e.day_index === today).sort(byTime);
  // Next study day after today (wrapping to Sunday), for days with no lectures.
  const nextDay = [1, 2, 3, 4, 5, 6, 7].map((k) => (today + k) % 7).find((d) => entries.some((e) => e.day_index === d));
  const stateOf = (e: ScheduleEntry) => {
    const [s, f] = e.time.split(" - ").map(toMinutes);
    return now >= f ? "done" : now >= s ? "now" : "upcoming";
  };
  const nextId = todays.find((e) => stateOf(e) === "upcoming")?.record_id;

  return (
    <div className="stagger space-y-6">
      {/* The term in three numbers */}
      <div className="bp grid grid-cols-3 [&>*]:min-w-0">
        {[
          { icon: BookOpen, value: schedule.summary.courses_count, label: t.coursesStat },
          { icon: Clock, value: schedule.summary.total_hours, label: t.hoursStat },
          { icon: CalendarDays, value: schedule.summary.study_days_count, label: t.daysStat },
        ].map(({ icon: Icon, value, label }, i) => (
          <div key={label} className={clsx("flex flex-col gap-2 p-3 sm:p-4", i > 0 && "border-s border-line")}>
            <span className="flex items-center justify-between gap-2">
              <span className="label-mono truncate">
                {String(i + 1).padStart(2, "0")} · {label}
              </span>
              <Icon className="size-3.5 shrink-0 text-brand" aria-hidden />
            </span>
            <span className="text-2xl leading-none font-bold tracking-tight tabular-nums sm:text-3xl">
              <CountUp value={value} />
            </span>
          </div>
        ))}
      </div>
      {schedule.semester && <p className="-mt-3 text-xs text-muted">{schedule.semester.name}</p>}

      {/* Today first */}
      <section className="card overflow-hidden">
        <header className="flex items-center justify-between gap-2 border-b border-line bg-gradient-to-l from-brand-soft/70 to-transparent px-4 py-3 sm:px-5">
          <h2 className="flex items-center gap-2.5 font-semibold">
            <span className="marker" aria-hidden />
            {t.todayTitle}
            {today >= 0 && today < t.days.length && <span className="text-sm font-normal text-muted">· {t.days[today]}</span>}
          </h2>
          {todays.length > 0 && <span className="text-xs text-muted">{format(t.lectures, { n: todays.length })}</span>}
        </header>
        {todays.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">
            {t.noClassesToday} {nextDay != null && nextDay < t.days.length && format(t.nextStudyDay, { day: t.days[nextDay] })}
          </p>
        ) : (
          <ol className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-4">
            {todays.map((e) => {
              const state = stateOf(e);
              const label = state === "now" ? t.nowLabel : e.record_id === nextId ? t.nextLabel : state === "done" ? t.doneLabel : null;
              const [start, end] = e.time.split(" - ");
              return (
                <li key={e.record_id} className={clsx("space-y-1.5", state === "done" && "opacity-55")}>
                  <p className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      <bdi>{start}</bdi> – <bdi>{end}</bdi>
                    </span>
                    {label && (
                      <span
                        className={clsx(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          state === "now" ? "bg-ok-soft text-ok" : state === "done" ? "bg-surface-2 text-muted" : "bg-brand-soft text-brand",
                        )}
                      >
                        {state === "now" && <span className="me-1 inline-block size-1.5 animate-pulse rounded-full bg-ok align-middle" aria-hidden />}
                        {label}
                      </span>
                    )}
                  </p>
                  <LectureCard entry={e} t={t} />
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Phones and tablets: one day at a time */}
      <DayTabs entries={entries} today={today} t={t} />

      {/* Wide screens: the whole week */}
      <section className="card hidden overflow-hidden lg:block" aria-label={t.weekTitle}>
        <table className="w-full table-fixed border-collapse text-sm">
          <caption className="sr-only">{t.title}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="w-28 p-3 text-start text-xs font-medium text-muted">
                {t.time}
              </th>
              {t.days.map((day, i) => (
                <th key={day} scope="col" className="p-2.5">
                  <span
                    className={clsx(
                      "inline-flex rounded-full px-3 py-1 text-sm font-semibold",
                      i === today ? "bg-navy text-navy-fg dark:bg-brand dark:text-brand-fg" : "text-fg",
                    )}
                  >
                    {day}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TIME_SLOTS.map((slot) => {
              const [start, end] = slot.split(" - ");
              return (
                <tr key={slot} className="border-b border-line last:border-0">
                  <th scope="row" className="p-3 text-start align-top text-xs font-normal whitespace-nowrap text-muted">
                    <span className="block font-semibold text-fg">
                      <bdi>{start}</bdi>
                    </span>
                    <bdi>{end}</bdi>
                  </th>
                  {t.days.map((day, i) => {
                    const entry = at(i, slot);
                    return (
                      <td key={day} className={clsx("h-28 p-1.5 align-top", i === today && "bg-brand-soft/35")}>
                        {entry && <LectureCard entry={entry} t={t} compact />}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
