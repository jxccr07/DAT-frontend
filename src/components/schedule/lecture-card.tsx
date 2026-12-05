import { FlaskConical, MapPin, Presentation } from "lucide-react";
import clsx from "clsx";
import type { Dictionary } from "@/i18n/types";
import type { ScheduleEntry } from "@/lib/types";

/** One lecture: name, code and section, theory or lab, and the room. */
export function LectureCard({ entry, t, compact }: { entry: ScheduleEntry; t: Dictionary["schedule"]; compact?: boolean }) {
  const Icon = entry.is_lab ? FlaskConical : Presentation;
  return (
    <article
      className={clsx(
        "lift h-full rounded-lg border-s-4 bg-surface text-start ring-1 ring-line",
        compact ? "p-2.5" : "p-3",
        entry.is_lab ? "border-warn" : "border-brand",
      )}
    >
      <p className={clsx("leading-snug font-semibold", compact ? "line-clamp-2 text-xs" : "text-sm")} dir="auto">
        {entry.name}
      </p>
      <p className="mt-1 text-[11px] text-muted">
        <span dir="ltr">{entry.code}</span> · {t.section} {entry.section}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className={clsx("inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold", entry.is_lab ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand")}>
          <Icon className="size-3" aria-hidden />
          {entry.is_lab ? t.lab : t.theory}
        </span>
        <span className="inline-flex items-center gap-1 text-muted">
          <MapPin className="size-3" aria-hidden />
          <span dir="ltr">{entry.room_code}</span>
        </span>
      </p>
    </article>
  );
}
