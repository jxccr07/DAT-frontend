"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, ChevronLeft, Loader2, MessageCircle } from "lucide-react";
import clsx from "clsx";
import { markAlertSeenAction } from "@/lib/actions";
import { format, type Dictionary, type Locale } from "@/i18n/types";
import { useToast } from "@/components/ui/toast";
import { parseApiDate } from "@/lib/format";
import { Avatar } from "./chat/avatar";
import { shortWhen } from "./chat/chat-shell";

export type QueueKind = "drop" | "meet" | "reply" | "priority";

/** One student who needs the advisor, with everything about them gathered on one row. */
export type QueueEntry = {
  id: number;
  name: string;
  tags: { kind: QueueKind; n: number }[];
  line: string;
  at: string | null;
  facts: { tone: "bad" | "ok" | "muted"; value: string; label: string }[];
  alertIds: number[];
};

const tagTone: Record<QueueKind, string> = {
  drop: "bg-bad-soft text-bad",
  reply: "bg-brand-soft text-brand",
  meet: "bg-warn-soft text-warn",
  priority: "bg-surface-2 text-muted",
};
const factTone = { bad: "text-bad", ok: "text-ok", muted: "text-fg" } as const;
const SHOWN = 5;

/**
 * "Needs you": decisions, replies, meeting requests and this week's priorities, one row per student
 * (no more three cards for the same person). A row opens in place with the numbers and the next step.
 */
export function AttentionQueue({ entries, locale, t, errors }: { entries: QueueEntry[]; locale: Locale; t: Dictionary["advisor"]; errors: Dictionary["errors"] }) {
  const [filter, setFilter] = useState<QueueKind | "all">("all");
  const [open, setOpen] = useState<number | null>(entries[0]?.id ?? null);
  const [all, setAll] = useState(false);
  const [handled, setHandled] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const toast = useToast();

  const live = entries.filter((e) => !handled.has(e.id));
  const counts = (kind: QueueKind) => live.filter((e) => e.tags.some((g) => g.kind === kind)).length;
  const list = live.filter((e) => filter === "all" || e.tags.some((g) => g.kind === filter));
  const shown = all ? list : list.slice(0, SHOWN);
  const q = t.queue;

  const markHandled = (entry: QueueEntry) =>
    start(async () => {
      for (const id of entry.alertIds) {
        const result = await markAlertSeenAction(id, locale);
        if (!result.ok) {
          toast("error", (errors as Record<string, string>)[result.code] ?? errors.unknown);
          return;
        }
      }
      setHandled((s) => new Set(s).add(entry.id));
      toast("success", format(q.handled, { name: entry.name.split(" ")[0] }));
    });

  const tabs: { key: QueueKind | "all"; label: string; n: number }[] = [
    { key: "all", label: q.all, n: live.length },
    { key: "drop", label: q.decisions, n: counts("drop") },
    { key: "reply", label: q.replies, n: counts("reply") },
    { key: "meet", label: q.meetings, n: counts("meet") },
  ];

  return (
    <section className="card overflow-hidden" aria-labelledby="queue-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <h2 id="queue-title" className="flex items-center gap-2 font-semibold">
          <span className="marker" aria-hidden />
          {q.title}
        </h2>
        <div role="tablist" aria-label={q.title} className="flex gap-0.5 rounded-md bg-surface-2 p-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={clsx(
                "rounded-[5px] px-2.5 py-1 text-xs font-semibold transition-colors duration-200",
                filter === tab.key ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
              )}
            >
              {tab.label}
              <span className="ms-1 font-mono text-[11px]">{tab.n}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">{q.empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((e) => {
            const isOpen = open === e.id;
            const reply = e.tags.some((g) => g.kind === "reply");
            return (
              <li key={e.id} className="animate-[dat-rise_250ms_ease-out]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : e.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-start transition-colors duration-200 hover:bg-surface-2/60 max-sm:flex-wrap sm:px-5"
                >
                  <Avatar name={e.name} size="sm" dot={e.alertIds.length > 0 || reply} />
                  <span className="min-w-0 flex-1">
                    <span dir="auto" className="block truncate text-sm font-semibold">
                      {e.name}
                    </span>
                    <span dir="auto" className="mt-0.5 block truncate text-xs text-muted">
                      {e.line}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-wrap justify-end gap-1 max-sm:order-3 max-sm:w-full max-sm:justify-start max-sm:ps-12">
                    {e.tags.map((g) => (
                      <span key={g.kind} className={clsx("rounded px-1.5 py-px text-[11px] font-semibold whitespace-nowrap", tagTone[g.kind])}>
                        {q.tags[g.kind]}
                        {g.n > 1 && ` ×${g.n}`}
                      </span>
                    ))}
                  </span>
                  {e.at && (
                    <time suppressHydrationWarning className="w-14 shrink-0 text-end font-mono text-[11px] text-muted max-sm:hidden">
                      {shortWhen(parseApiDate(e.at), locale, t)}
                    </time>
                  )}
                  <ChevronLeft className={clsx("size-4 shrink-0 text-muted transition-transform duration-300 ltr:rotate-180", isOpen && "-rotate-90 ltr:rotate-90")} aria-hidden />
                </button>

                {/* Opens in place: the numbers, then the next step */}
                <div className={clsx("grid transition-[grid-template-rows] duration-300 ease-out", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <div className="overflow-hidden">
                    <div className="space-y-3 px-4 pb-4 sm:ps-17 sm:pe-5">
                      {e.facts.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {e.facts.map((f) => (
                            <div key={f.label} className="rounded-md border border-line px-3 py-2 text-xs text-muted">
                              <b className={clsx("block text-xl tracking-tight", factTone[f.tone])}>{f.value}</b>
                              {f.label}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/${locale}/advisor/students/${e.id}`} className="btn-navy h-9 px-4 text-xs">
                          {t.openStudent}
                        </Link>
                        {reply && (
                          <Link href={`/${locale}/advisor/messages/${e.id}`} className="btn-outline h-9 px-4 text-xs">
                            <MessageCircle className="size-3.5" aria-hidden />
                            {q.reply}
                          </Link>
                        )}
                        {e.alertIds.length > 0 && (
                          <button type="button" onClick={() => markHandled(e)} disabled={pending} className="btn-outline h-9 px-4 text-xs">
                            {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                            {t.markSeen}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {list.length > SHOWN && (
        <button type="button" onClick={() => setAll((v) => !v)} className="block w-full border-t border-line py-3 text-sm font-semibold text-brand hover:bg-surface-2/60">
          {all ? q.showLess : format(q.showAll, { n: list.length })}
        </button>
      )}
    </section>
  );
}
