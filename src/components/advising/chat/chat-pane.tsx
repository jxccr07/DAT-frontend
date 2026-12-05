"use client";

import Link from "next/link";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { ArrowRight, Check, CheckCheck, Loader2, Send } from "lucide-react";
import clsx from "clsx";
import { sendAdvisorMessageAction, sendStudentMessageAction } from "@/lib/actions";
import { parseApiDate } from "@/lib/format";
import { format, type Dictionary, type Locale } from "@/i18n/types";
import { useToast } from "@/components/ui/toast";
import type { Message } from "@/lib/types";
import { Avatar } from "./avatar";
import { dayDiff } from "./chat-shell";

type Props = {
  /** Who is looking: their own messages are the blue bubbles. */
  viewer: "advisor" | "student";
  /** The other side of the conversation, shown in the header. */
  peer: { name: string; subtitle?: string | null; chip?: { tone: "ok" | "warn" | "bad"; label: string } | null };
  /** Required when the advisor writes: which student. */
  studentId?: number;
  /** The signed-in user: drafts are kept per person, never shown to whoever signs in next. */
  ownerId: number;
  /** Phones: where the back arrow goes (the advisor's list). */
  backHref?: string;
  /** Extra button on the header's far side (student file, copy email...). */
  headerAction?: React.ReactNode;
  messages: Message[];
  locale: Locale;
  t: Dictionary["advisor"];
  m: Dictionary["messages"];
  errors: Dictionary["errors"];
};

type Bubble = Message & { pending?: boolean };

const toneClass = { ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad" } as const;

/** One conversation: header, bubbles grouped by day, and a composer that sends instantly (optimistic). */
export function ChatPane({ viewer, peer, studentId, ownerId, backHref, headerAction, messages, locale, t, m, errors }: Props) {
  const draftKey = `dat-draft:${ownerId}:${studentId ?? "advisor"}`;
  const [body, setBody] = useState(() => {
    try {
      return typeof window === "undefined" ? "" : (sessionStorage.getItem(draftKey) ?? "");
    } catch {
      return "";
    }
  });
  // Kept while typing; removed only once the server confirms the send (so a reload mid-send loses nothing).
  useEffect(() => {
    try {
      if (body) sessionStorage.setItem(draftKey, body);
    } catch {
      /* storage blocked: the draft just isn't kept */
    }
  }, [body, draftKey]);
  const [pending, start] = useTransition();
  const [bubbles, addBubble] = useOptimistic<Bubble[], Bubble>(messages, (list, next) => [...list, next]);
  const toast = useToast();
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB";
  const timeFmt = new Intl.DateTimeFormat(tag, { hour: "numeric", minute: "2-digit" });
  const dayFmt = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long" });

  // Keep the newest message in view (instantly on open, smoothly when one is added).
  const first = useRef(true);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: first.current ? "instant" : "smooth" });
    first.current = false;
  }, [bubbles.length]);

  // The box grows with the text, up to a few lines.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [body]);

  const send = () => {
    const text = body.trim();
    if (!text || pending) return;
    setBody("");
    start(async () => {
      addBubble({ id: -Date.now(), sender: viewer, body: text, read_at: null, created_at: new Date().toISOString(), pending: true });
      const result =
        viewer === "advisor" && studentId
          ? await sendAdvisorMessageAction({ studentId, body: text }, locale)
          : await sendStudentMessageAction({ body: text }, locale);
      if (result.ok) {
        try {
          if (sessionStorage.getItem(draftKey) === text) sessionStorage.removeItem(draftKey);
        } catch {
          /* storage blocked */
        }
      } else {
        setBody(text); // give the text back so nothing is lost
        toast("error", (errors as Record<string, string>)[result.code] ?? errors.unknown);
      }
    });
  };

  return (
    <>
      {/* Who this is with */}
      <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-4">
        {backHref && (
          <Link href={backHref} className="grid size-9 place-items-center rounded-full hover:bg-surface-2 lg:hidden" aria-label={t.chatBack}>
            <ArrowRight className="size-5 ltr:rotate-180" aria-hidden />
          </Link>
        )}
        <Avatar name={peer.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate text-sm font-bold">
            {peer.name}
          </p>
          {peer.chip ? (
            <span className={clsx("mt-0.5 inline-flex rounded-full px-2 py-px text-[11px] font-semibold", toneClass[peer.chip.tone])}>{peer.chip.label}</span>
          ) : (
            peer.subtitle && (
              <p dir="auto" className="truncate text-xs text-muted">
                {peer.subtitle}
              </p>
            )
          )}
        </div>
        {headerAction}
      </header>

      {/* The conversation */}
      <div
        className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(var(--line)_1px,transparent_1px)] [background-size:18px_18px] px-3 py-4 sm:px-5"
        aria-live="polite"
        tabIndex={0}
        role="log"
        aria-label={peer.name}
      >
        {bubbles.length === 0 && (
          <div className="grid h-full place-items-center text-center">
            <div className="space-y-3">
              <Avatar name={peer.name} />
              <p className="text-sm text-muted">{format(t.chatStart, { name: peer.name.replace(/^(د\.|Dr\.)\s*/i, "").split(" ")[0] })}</p>
            </div>
          </div>
        )}

        <ol className="space-y-1.5">
          {bubbles.map((msg, i) => {
            const at = parseApiDate(msg.created_at);
            const day = at.toDateString();
            const prev = bubbles[i - 1];
            const separator = !prev || parseApiDate(prev.created_at).toDateString() !== day;
            const mine = msg.sender === viewer;
            const next = bubbles[i + 1];
            const lastOfRun = !next || next.sender !== msg.sender || parseApiDate(next.created_at).toDateString() !== day;
            const diff = dayDiff(at);
            return (
              <li key={msg.id} className="animate-[dat-rise_180ms_ease-out]">
                {separator && (
                  <p className="my-3 flex justify-center">
                    <span suppressHydrationWarning className="rounded-full bg-surface px-3 py-1 text-[11px] font-medium text-muted shadow-sm ring-1 ring-line">
                      {diff === 0 ? t.chatToday : diff === 1 ? t.chatYesterday : dayFmt.format(at)}
                    </span>
                  </p>
                )}
                <div className={clsx("flex", mine ? "justify-start" : "justify-end")}>
                  <div
                    className={clsx(
                      "max-w-[82%] px-3.5 py-2 text-sm shadow-sm sm:max-w-[70%]",
                      mine ? "bg-brand text-brand-fg" : "bg-surface text-fg ring-1 ring-line",
                      // Speech-bubble corner on the sender's side, only on the last bubble of a run.
                      "rounded-2xl",
                      lastOfRun && (mine ? "rounded-ss-md" : "rounded-se-md"),
                      msg.pending && "opacity-70",
                    )}
                  >
                    <p dir="auto" className="leading-relaxed whitespace-pre-line">
                      {msg.body}
                    </p>
                    <p className={clsx("mt-1 flex items-center justify-end gap-1 text-[10px]", mine ? "text-brand-fg/95" : "text-muted")}>
                      <span suppressHydrationWarning>{timeFmt.format(at)}</span>
                      {mine &&
                        (msg.pending ? (
                          <Loader2 className="size-3 animate-spin" aria-label={m.sending} />
                        ) : msg.read_at ? (
                          <CheckCheck className="size-3.5" aria-label={m.seen} />
                        ) : (
                          <Check className="size-3.5" aria-label={t.inboxSent} />
                        ))}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div ref={endRef} />
      </div>

      {/* Reply */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-end gap-2 border-t border-line bg-surface p-2.5 sm:p-3"
      >
        <label htmlFor="chat-input" className="sr-only">
          {m.placeholder}
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter is a new line (not while composing Arabic with an IME).
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={m.placeholder}
          title={t.chatEnterHint}
          rows={1}
          maxLength={2000}
          dir="auto"
          suppressHydrationWarning
          className="input max-h-36 min-h-11 flex-1 resize-none rounded-3xl px-4 py-2.5 leading-6"
        />
        <button
          type="submit"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-fg transition-[transform,opacity] duration-150 active:scale-95 disabled:opacity-40"
          disabled={!body.trim()}
          aria-label={m.send}
        >
          <Send className="size-5 rtl:-scale-x-100" aria-hidden />
        </button>
      </form>
    </>
  );
}
