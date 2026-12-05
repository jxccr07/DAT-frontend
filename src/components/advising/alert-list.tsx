"use client";

import Link from "next/link";
import { parseApiDate } from "@/lib/format";
import { useTransition } from "react";
import { BellRing, CalendarClock, Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import { markAlertSeenAction } from "@/lib/actions";
import { format, type Dictionary, type Locale } from "@/i18n/types";
import { qty, type Units } from "@/i18n/plural";
import { useToast } from "@/components/ui/toast";
import { pct } from "@/components/twin/twin-format";
import type { AdvisorAlert } from "@/lib/types";
import { Avatar } from "./chat/avatar";

type Props = {
  alerts: AdvisorAlert[];
  locale: Locale;
  t: Dictionary["advisor"];
  errors: Dictionary["errors"];
  units: Units;
  showStudent?: boolean;
  /** Empty-state text; defaults to the advisor-wide one. */
  emptyText?: string;
};

/** Costly decisions students went ahead with, newest unseen first, with the numbers they were shown. */
export function AlertList({ alerts, locale, t, errors, units, showStudent = true, emptyText }: Props) {
  if (alerts.length === 0) return <p className="p-5 text-sm text-muted">{emptyText ?? t.alertsEmpty}</p>;

  return (
    <ul className="divide-y divide-line">
      {alerts.map((alert) => (
        <AlertRow key={alert.id} alert={alert} locale={locale} t={t} errors={errors} units={units} showStudent={showStudent} />
      ))}
    </ul>
  );
}

function AlertRow({ alert, locale, t, errors, units, showStudent }: { alert: AdvisorAlert } & Omit<Props, "alerts">) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const d = alert.details;
  const unseen = alert.seen_at === null;
  const when = new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parseApiDate(alert.created_at));

  const markSeen = () =>
    start(async () => {
      const result = await markAlertSeenAction(alert.id, locale);
      if (!result.ok) toast("error", (errors as Record<string, string>)[result.code] ?? errors.unknown);
    });

  const meeting = alert.type === "meeting_request";

  return (
    <li className={clsx("space-y-3 px-4 py-4 sm:px-5", !unseen && "opacity-60")}>
      <div className="flex items-center gap-3">
        {showStudent && <Avatar name={alert.student.full_name} size="sm" dot={unseen} />}
        <div className="min-w-0 flex-1">
          {showStudent && (
            <Link href={`/${locale}/advisor/students/${alert.student.id}`} className="block truncate font-semibold hover:text-brand">
              <span dir="auto">{alert.student.full_name}</span>
            </Link>
          )}
          <p className="truncate text-xs text-muted">
            {meeting
              ? alert.course
                ? format(t.alertRequest, { course: alert.course.name })
                : t.alertRequestNoCourse
              : format(t.alertDrop, { course: alert.course?.name ?? "—" })}
            <span aria-hidden> · </span>
            {when}
          </p>
        </div>
        <span
          className={clsx(
            "inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-semibold",
            meeting ? "bg-warn-soft text-warn" : "bg-bad-soft text-bad",
          )}
        >
          {meeting ? <CalendarClock className="size-3" aria-hidden /> : <BellRing className="size-3" aria-hidden />}
          {meeting ? t.tagMeeting : t.tagDecision}
        </span>
      </div>

      {d && (d.headline || d.extra_hours >= 0.5 || d.below_min) && (
        <ul className="space-y-1 rounded-md bg-surface-2 p-3 text-xs leading-5">
          {/* Lead with the same headline the student saw; older alerts fall back to the extra hours. */}
          {d.headline ? (
            <li>
              {format(d.headline.source === "course" ? t.alertHeadline : t.alertHeadlineGeneral, {
                a: d.headline.delayed_with >= 0.955 ? t.riskOver : pct(d.headline.delayed_with),
                b: d.headline.delayed_without >= 0.955 ? t.riskOver : pct(d.headline.delayed_without),
              })}
            </li>
          ) : (
            d.extra_hours >= 0.5 && <li>{format(t.alertExtra, { h: qty(units, "hours", d.extra_hours) })}</li>
          )}
          {d.below_min && <li className="text-warn">{format(t.alertBelowMin, { h: qty(units, "hours", d.hours_after), min: qty(units, "hours", d.min_hours) })}</li>}
        </ul>
      )}

      <div className="flex gap-2">
        {showStudent && (
          <Link href={`/${locale}/advisor/students/${alert.student.id}`} className="btn-navy h-10 flex-1 text-xs sm:h-9 sm:flex-none sm:px-4">
            {t.openStudent}
          </Link>
        )}
        {unseen ? (
          <button type="button" className="btn-outline h-10 flex-1 px-3 text-xs sm:h-9 sm:flex-none" onClick={markSeen} disabled={pending}>
            {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
            {t.markSeen}
          </button>
        ) : (
          <span className="inline-flex h-10 items-center gap-1 px-2 text-xs text-muted sm:h-9">
            <Check className="size-3.5" aria-hidden />
            {t.seen}
          </span>
        )}
      </div>
    </li>
  );
}
