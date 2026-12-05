"use client";

import { useState } from "react";
import { qty } from "@/i18n/plural";
import { Ltr } from "@/components/rich-format";
import { Calculator, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import { GRADE_SCALE, formatGpa } from "@/lib/academic";
import { format, type Dictionary } from "@/i18n/types";
import type { TwinComparison } from "@/lib/types";

type Course = { id: number; name: string; code: string; hours: number };

type Props = {
  totals: { qualityPoints: number; hours: number };
  currentGpa: number | null;
  courses: Course[];
  dict: Pick<Dictionary, "grades" | "common" | "twin">;
  failImpact: TwinComparison | null;
};

/** "What if" GPA: pick an expected grade per current course, see the new cumulative GPA. */
export function GpaSimulator({ totals, currentGpa, courses, dict, failImpact }: Props) {
  const t = dict.grades;
  const [picks, setPicks] = useState<Record<number, string>>(() =>
    Object.fromEntries(courses.map((c) => [c.id, "B"])),
  );

  const extra = courses.reduce(
    (acc, course) => {
      const points = GRADE_SCALE.find((g) => g.letter === picks[course.id])?.points ?? 0;
      return { qp: acc.qp + points * course.hours, hours: acc.hours + course.hours };
    },
    { qp: 0, hours: 0 },
  );

  const totalHours = totals.hours + extra.hours;
  const expected = totalHours > 0 ? (totals.qualityPoints + extra.qp) / totalHours : null;
  const delta = expected != null && currentGpa != null ? expected - currentGpa : null;
  const anyFail = courses.some((c) => picks[c.id] === "F");

  const pickTone = (letter: string) =>
    letter === "F" || letter.startsWith("D") ? "bg-bad-soft text-bad" : letter.startsWith("A") ? "bg-ok-soft text-ok" : letter.startsWith("B") ? "bg-brand-soft text-brand" : "bg-warn-soft text-warn";
  const up = delta != null && delta >= 0.05 && !anyFail;
  const down = delta != null && (delta <= -0.05 || anyFail);

  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-line px-5 py-3.5">
        <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand">
          <Calculator className="size-[18px]" aria-hidden />
        </span>
        <div>
          <h2 className="font-semibold">{t.simulator}</h2>
          <p className="text-xs text-muted">{t.simulatorBody}</p>
        </div>
      </div>

      {/* The answer first */}
      <div className="grid grid-cols-3 items-end gap-2 bg-gradient-to-b from-brand-soft/60 to-transparent px-5 py-4 text-center" aria-live="polite">
        <div>
          <p className="text-[11px] text-muted">{t.current}</p>
          <p className="text-lg font-bold tabular-nums">{formatGpa(currentGpa)}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted">{t.expectedGpa}</p>
          <p className="text-3xl leading-tight font-bold text-brand tabular-nums transition-colors">{formatGpa(expected)}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted">{t.change}</p>
          <p
            className={clsx(
              "mx-auto inline-flex rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums transition-colors duration-300",
              up ? "bg-ok-soft text-ok" : down ? "bg-bad-soft text-bad" : "bg-surface-2 text-muted",
            )}
            dir="ltr"
          >
            {delta == null ? "—" : `${delta >= 0 ? "+" : ""}${delta.toFixed(2)}`}
          </p>
        </div>
      </div>

      <div className="px-5 pb-5">
        {courses.length === 0 ? (
          <p className="pt-2 text-sm text-muted">{t.noCurrent}</p>
        ) : (
          <ul className="space-y-2">
            {courses.map((course) => (
              <li key={course.id} className="flex items-center gap-3 rounded-lg border border-line p-2.5 ps-3">
                <label htmlFor={`sim-${course.id}`} className="min-w-0 flex-1">
                  <span dir="auto" className="block truncate text-sm font-medium">
                    {course.name}
                  </span>
                  <span className="text-xs text-muted">{qty(dict.common.units, "hours", course.hours)}</span>
                </label>
                {/* The letter is drawn centred by us; the real select sits on top, invisible, so the phone's own
                    picker still opens (Safari ignores text-align inside a select). */}
                <span
                  className={clsx(
                    "relative grid h-10 w-20 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors duration-200 focus-within:ring-3 focus-within:ring-brand/25",
                    pickTone(picks[course.id]),
                  )}
                >
                  <span aria-hidden dir="ltr">
                    {picks[course.id]}
                  </span>
                  <select
                    id={`sim-${course.id}`}
                    value={picks[course.id]}
                    onChange={(e) => setPicks((p) => ({ ...p, [course.id]: e.target.value }))}
                    aria-label={`${t.pickGrade}: ${course.name}`}
                    className="absolute inset-0 size-full cursor-pointer appearance-none rounded-full opacity-0 focus:outline-none"
                    dir="ltr"
                  >
                    {GRADE_SCALE.map((g) => (
                      <option key={g.letter} value={g.letter}>
                        {g.letter}
                      </option>
                    ))}
                  </select>
                </span>
              </li>
            ))}
          </ul>
        )}

        <details className="group mt-3 text-xs text-muted">
          <summary className="cursor-pointer list-none font-medium hover:text-fg [&::-webkit-details-marker]:hidden">{t.scale}</summary>
          <p className="mt-1.5 leading-5">
            {GRADE_SCALE.map((g, i) => (
              <span key={g.letter}>
                {i > 0 && " · "}
                <Ltr>{`${g.letter} ${g.points}`}</Ltr>
              </span>
            ))}
          </p>
        </details>

        {/* What-if beyond GPA: what failing did to similar students' progress */}
        {anyFail && failImpact && (
          <div className="mt-4 flex gap-2.5 rounded-lg bg-bad-soft p-3 text-sm" aria-live="polite">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden />
            <div>
              <p className="font-semibold text-bad">{dict.twin.failTitle}</p>
              <p className="mt-0.5 text-xs leading-5 text-fg/80">
                {format(dict.twin.failBody, { a: qty(dict.common.units, "hours", failImpact.gap_with), b: qty(dict.common.units, "hours", failImpact.gap_without) })}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
