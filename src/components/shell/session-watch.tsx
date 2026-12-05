"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Clock, Loader2 } from "lucide-react";
import { logoutAction } from "@/lib/actions";
import type { Dictionary, Locale } from "@/i18n/types";

const WARN_MS = 2 * 60 * 1000;
const readExpiry = () => Number(document.cookie.match(/(?:^|;\s*)dat_exp=(\d+)/)?.[1] ?? 0);

/**
 * Two minutes before the session ends, say so (with a countdown) instead of letting the next click
 * land on the sign-in page. A half-typed message is kept in the tab and comes back after signing in.
 * At the end, the expired-session route clears the cookie and opens sign-in with a note.
 */
export function SessionWatch({ locale, role, t }: { locale: Locale; role: "student" | "advisor"; t: Dictionary["session"] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    let warned = false;
    const tick = () => {
      const exp = readExpiry();
      if (!exp) return;
      const ms = exp - Date.now();
      if (ms <= 0) {
        // At most once a minute: if the server says the session is still fine (a wrong device clock),
        // it clears the hint; this guard makes sure nothing can loop either way.
        try {
          const last = Number(sessionStorage.getItem("dat-expired-at") ?? 0);
          if (Date.now() - last < 60_000) return;
          sessionStorage.setItem("dat-expired-at", String(Date.now()));
        } catch {
          /* storage blocked: the server-side cookie clear still prevents a loop */
        }
        window.location.replace(`/api/session/expired?lang=${locale}`);
        return;
      }
      if (ms <= WARN_MS) {
        setLeft(Math.ceil(ms / 1000));
        if (!warned && !ref.current?.open) {
          warned = true;
          ref.current?.showModal();
        }
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [locale]);

  const signInAgain = () =>
    start(async () => {
      const data = new FormData();
      data.set("lang", locale);
      data.set("portal", role);
      const { to } = await logoutAction(data);
      // Drafts stay: they are kept per user and come back once this person signs in again.
      window.location.replace(to);
    });

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <dialog
      ref={ref}
      aria-labelledby="session-title"
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-0 text-fg shadow-xl backdrop:bg-navy/60"
    >
      <div className="p-6">
        <h2 id="session-title" className="flex items-center gap-2.5 text-lg font-semibold">
          <Clock className="size-5 text-warn" aria-hidden />
          {t.title}{" "}
          <span className="font-mono tabular-nums" dir="ltr" aria-live="polite">
            {mm}:{ss}
          </span>
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">{t.body}</p>
        <form method="dialog" className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="submit" className="btn-outline" autoFocus>
            {t.later}
          </button>
          <button type="button" className="btn-navy" onClick={signInAgain} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {t.again}
          </button>
        </form>
      </div>
    </dialog>
  );
}
