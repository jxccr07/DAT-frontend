"use client";

import { useState } from "react";
import clsx from "clsx";
import type { Dictionary } from "@/i18n/types";
import type { ScheduleEntry } from "@/lib/types";
import { LectureCard } from "./lecture-card";

/** Phones and tablets: one day at a time, picked from a row of day chips (today first selected). */
export function DayTabs({ entries, today, t }: { entries: ScheduleEntry[]; today: number; t: Dictionary["schedule"] }) {
  const firstWithClasses = t.days.findIndex((_, i) => entries.some((e) => e.day_index === i));
  const [day, setDay] = useState(today >= 0 && today < t.days.length ? today : Math.max(0, firstWithClasses));
  const list = entries.filter((e) => e.day_index === day).sort((a, b) => a.time.localeCompare(b.time));

  return (
    <section className="card overflow-hidden lg:hidden">
      <div role="tablist" aria-label={t.weekTitle} className="grid grid-cols-5 gap-1 border-b border-line p-2">
        {t.days.map((name, i) => {
          const n = entries.filter((e) => e.day_index === i).length;
          const on = i === day;
          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setDay(i)}
              className={clsx(
                "relative flex flex-col items-center gap-0.5 rounded-lg py-2 text-xs font-semibold transition-colors duration-200",
                on ? "bg-navy text-navy-fg dark:bg-brand dark:text-brand-fg" : "text-muted hover:bg-surface-2",
              )}
            >
              <span className="truncate">{name}</span>
              <span className="text-[11px] font-medium">{n}</span>
              {i === today && !on && <span className="absolute top-1 end-1.5 size-1.5 rounded-full bg-brand" aria-label={t.today} />}
            </button>
          );
        })}
      </div>
      <ul key={day} className="space-y-2.5 p-3">
        {list.length === 0 && <li className="p-6 text-center text-sm text-muted">{t.empty}</li>}
        {list.map((entry) => {
          const [start, end] = entry.time.split(" - ");
          return (
            <li key={entry.record_id} className="flex animate-[dat-rise_200ms_ease-out] gap-3">
              <span className="flex w-12 shrink-0 flex-col pt-2.5 text-xs font-semibold">
                <bdi>{start}</bdi>
                <bdi className="text-[11px] font-normal text-muted">{end}</bdi>
              </span>
              <div className="flex-1">
                <LectureCard entry={entry} t={t} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
