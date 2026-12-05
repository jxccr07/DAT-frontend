"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Check, CheckCheck, Search } from "lucide-react";
import clsx from "clsx";
import { parseApiDate } from "@/lib/format";
import type { AdvisorConversation } from "@/lib/types";
import type { Dictionary, Locale } from "@/i18n/types";
import { Avatar } from "./avatar";

type T = Dictionary["advisor"];

/**
 * Messages in the shape of a chat app: the conversation list beside the open conversation
 * on wide screens; on a phone, either the list or the conversation fills the screen.
 */
export function ChatShell({ conversations, locale, t, children }: { conversations: AdvisorConversation[]; locale: Locale; t: T; children: React.ReactNode }) {
  const params = useParams<{ id?: string }>();
  const openId = params.id ? Number(params.id) : null;
  const [query, setQuery] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);

  // Opening a conversation reads it: drop its badge here at once instead of waiting for the next refresh.
  const rows = useMemo(() => conversations.map((c) => (c.id === openId ? { ...c, unread: 0 } : c)), [conversations, openId]);
  const unreadCount = rows.filter((c) => c.unread > 0).length;
  const q = query.trim();
  const shown = rows.filter((c) => (!onlyUnread || c.unread > 0) && (!q || c.full_name.includes(q)));

  return (
    <div className="card grid h-[calc(100dvh-14rem-env(safe-area-inset-bottom))] min-h-[30rem] grid-cols-1 overflow-hidden [&>*]:min-w-0 lg:h-[calc(100dvh-9rem)] lg:grid-cols-[minmax(18rem,22rem)_1fr]">
      {/* The list */}
      <aside className={clsx("flex min-h-0 flex-col border-line lg:border-e", openId !== null && "max-lg:hidden")}>
        <div className="space-y-2.5 border-b border-line p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.chatSearch}
              aria-label={t.chatSearch}
              className="input h-10 rounded-full ps-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1" role="tablist">
            {[
              { on: !onlyUnread, label: t.inboxAll, n: rows.length, set: false },
              { on: onlyUnread, label: t.inboxUnread, n: unreadCount, set: true },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={tab.on}
                onClick={() => setOnlyUnread(tab.set)}
                className={clsx(
                  "flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors duration-200",
                  tab.on ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
                )}
              >
                {tab.label}
                <span className={clsx("rounded-full px-1.5 text-[10px] leading-4", tab.set && tab.n > 0 ? "bg-brand text-brand-fg" : "bg-surface-2")}>{tab.n}</span>
              </button>
            ))}
          </div>
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {shown.length === 0 && <li className="p-6 text-center text-sm text-muted">{rows.length === 0 ? t.inboxEmpty : t.chatNoMatch}</li>}
          {shown.map((c) => (
            <ConversationRow key={c.id} c={c} active={c.id === openId} locale={locale} t={t} />
          ))}
        </ul>
      </aside>

      {/* The open conversation (or a hint to pick one) */}
      <section className={clsx("flex min-h-0 flex-col", openId === null && "max-lg:hidden")}>{children}</section>
    </div>
  );
}

function ConversationRow({ c, active, locale, t }: { c: AdvisorConversation; active: boolean; locale: Locale; t: T }) {
  const at = parseApiDate(c.last.created_at);
  const unread = c.unread > 0;
  const mine = c.last.sender === "advisor";
  return (
    <li>
      <Link
        href={`/${locale}/advisor/messages/${c.id}`}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors duration-200",
          active ? "bg-brand-soft" : "hover:bg-surface-2",
        )}
      >
        <Avatar name={c.full_name} dot={unread} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span dir="auto" className={clsx("truncate text-sm", unread ? "font-bold" : "font-semibold")}>
              {c.full_name}
            </span>
            <time suppressHydrationWarning dateTime={at.toISOString()} className={clsx("shrink-0 text-[11px]", unread ? "font-semibold text-brand" : "text-muted")}>
              {shortWhen(at, locale, t)}
            </time>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            {mine &&
              (c.last.read_at ? (
                <CheckCheck className="size-3.5 shrink-0 text-brand" aria-label={t.inboxRead} />
              ) : (
                <Check className="size-3.5 shrink-0 text-muted" aria-label={t.inboxSent} />
              ))}
            <span dir="auto" className={clsx("min-w-0 flex-1 truncate text-[13px]", unread ? "font-medium text-fg" : "text-muted")}>
              {mine && `${t.inboxYou} `}
              {c.last.body}
            </span>
            {unread && <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 text-[11px] leading-5 font-bold text-brand-fg">{c.unread}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** "10:42" today, "Yesterday", otherwise "25 Nov". */
export function shortWhen(at: Date, locale: Locale, t: Pick<T, "chatYesterday">) {
  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB";
  const days = dayDiff(at);
  if (days === 0) return new Intl.DateTimeFormat(tag, { hour: "numeric", minute: "2-digit" }).format(at);
  if (days === 1) return t.chatYesterday;
  return new Intl.DateTimeFormat(tag, { day: "numeric", month: "short" }).format(at);
}

/** Whole calendar days between `at` and today (0 = today). */
export function dayDiff(at: Date) {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((start(new Date()) - start(at)) / 86_400_000);
}
