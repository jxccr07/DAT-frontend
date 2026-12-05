"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarCheck, Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import { requestMeetingAction } from "@/lib/actions";
import type { Dictionary, Locale } from "@/i18n/types";

/**
 * "Ask my advisor for a meeting" from the drop screen. The student's own choice is what puts
 * them on the advisor's before-the-deadline list (viewing this screen alone never does).
 */
export function MeetingRequest({ courseId, locale, t, className }: { courseId: number | null; locale: Locale; t: Dictionary["twin"]; className: string }) {
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [pending, start] = useTransition();

  const ask = () =>
    start(async () => {
      const result = await requestMeetingAction(courseId, locale);
      setState(result.ok ? "sent" : "error");
    });

  if (state === "sent") {
    return (
      <p className="flex items-center gap-2 rounded-md bg-ok-soft p-3 text-sm text-ok" role="status">
        <Check className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">{t.meetingRequested}</span>
        <Link href={`/${locale}/messages`} className="text-xs font-medium underline-offset-2 hover:underline">
          {t.askAdvisor}
        </Link>
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md bg-brand-soft p-3 sm:flex-row sm:items-center">
      <span className="flex flex-1 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand text-brand-fg">
          <CalendarCheck className="size-5" aria-hidden />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-semibold">{t.notifyShort}</span>
          <span className={clsx("block text-xs leading-5", state === "error" ? "text-bad" : "text-muted")}>{t.requestMeetingHint}</span>
        </span>
      </span>
      <button type="button" className={clsx("btn-outline bg-surface", className)} onClick={ask} disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <CalendarCheck className="size-3.5" aria-hidden />}
        {t.requestMeeting}
      </button>
    </div>
  );
}
