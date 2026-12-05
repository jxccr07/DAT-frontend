"use client";

import { useEffect, useState } from "react";
import { Home, Loader2, RotateCcw } from "lucide-react";
import { DatMark } from "@/components/dat-mark";
import ar from "@/i18n/ar";
import en from "@/i18n/en";

type Props = {
  kind: "error" | "notFound";
  locale?: string;
  /** The caught error, when there is one: used for the reference code and to spot an outdated page. */
  error?: unknown;
  /** Soft retry (re-render the segment). Without it, the button reloads the whole page. */
  onRetry?: () => void;
};

const RELOAD_KEY = "dat-auto-reload";

/**
 * An error a page gets when it was loaded from an older build than the server now runs:
 * its server functions or script chunks no longer exist. A full reload fixes it.
 */
function isOutdatedPage(error: unknown) {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return /Failed to find Server Action|ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|deployment/i.test(text);
}

/** Whether to reload once (never in a loop) because the page is outdated. Claims the attempt as it decides. */
function claimOutdatedReload(error: unknown) {
  if (typeof window === "undefined" || !isOutdatedPage(error)) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 30_000) return false; // already tried: show the screen instead of looping
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/** Reloads once when the page is outdated. Returns true while that reload is on its way. */
function useOutdatedReload(error: unknown) {
  const [reloading] = useState(() => claimOutdatedReload(error));
  useEffect(() => {
    if (reloading) window.location.reload();
  }, [reloading]);
  return reloading;
}

export function ErrorScreen({ kind, locale, error, onRetry }: Props) {
  const isEn = locale === "en";
  const t = (isEn ? en : ar).errors;
  const home = `/${isEn ? "en" : "ar"}`;
  const reloading = useOutdatedReload(error);
  const digest = typeof error === "object" && error && "digest" in error ? String((error as { digest?: unknown }).digest ?? "") : "";

  const tag = kind === "notFound" ? t.notFoundTag : t.pageTag;
  const title = reloading ? t.updating : kind === "notFound" ? t.notFoundTitle : t.pageTitle;
  const body = kind === "notFound" ? t.notFoundBody : t.pageBody;

  return (
    <main
      id="main"
      dir={isEn ? "ltr" : "rtl"}
      className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-4 py-10"
    >
      {/* Soft brand glow and the logo's square dots as a faint grid behind the card */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-[60vh] bg-[radial-gradient(60%_60%_at_50%_0%,var(--brand-soft),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--line)_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:radial-gradient(70%_60%_at_50%_40%,#000,transparent)] opacity-70" />
      </div>

      <div className="flex w-full max-w-md flex-col items-center text-center">
        <a href={home} aria-label={t.backHome} className="mb-8 opacity-90 transition-opacity hover:opacity-100">
          <DatMark title="DAT" className="h-9 w-auto" />
        </a>

        <div className="card w-full p-7 shadow-[0_24px_60px_-28px_rgb(30_47_82/0.35)] sm:p-9">
          <Illustration kind={kind} />

          <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted">
            <span className="marker" aria-hidden />
            {tag}
          </span>

          <h1 className="mt-3 text-2xl font-bold leading-snug text-balance sm:text-[1.7rem]" role={reloading ? "status" : undefined}>
            {title}
          </h1>
          {!reloading && <p className="mx-auto mt-3 max-w-sm text-[0.95rem] leading-7 text-muted text-pretty">{body}</p>}

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {kind === "error" && (
              <button
                type="button"
                disabled={reloading}
                onClick={() => (onRetry ? onRetry() : window.location.reload())}
                className="btn-navy h-11 px-6 text-[0.95rem]"
              >
                {reloading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RotateCcw className="size-4" aria-hidden />}
                {t.reload}
              </button>
            )}
            <a href={home} className={kind === "error" ? "btn-outline h-11 px-6 text-[0.95rem]" : "btn-navy h-11 px-6 text-[0.95rem]"}>
              <Home className="size-4" aria-hidden />
              {t.backHome}
            </a>
          </div>
        </div>

        {digest && (
          <p className="mt-5 text-xs text-muted" dir="ltr">
            {t.errorCode}: <span className="font-mono">{digest}</span>
          </p>
        )}
      </div>
    </main>
  );
}

/**
 * The logo's square dot as a small grid. Error: one blue square slipped out of line.
 * Not found: an empty dashed slot where the page should be.
 */
function Illustration({ kind }: { kind: "error" | "notFound" }) {
  const cells = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      const missing = r === 1 && c === 2;
      cells.push(
        missing ? (
          <rect key={`${r}-${c}`} x={c * 26 + 1} y={r * 26 + 1} width="18" height="18" rx="4" fill="none" stroke="var(--brand)" strokeWidth="1.5" strokeDasharray="3 3" />
        ) : (
          <rect key={`${r}-${c}`} x={c * 26 + 1} y={r * 26 + 1} width="18" height="18" rx="4" fill="var(--surface-2)" stroke="var(--line)" />
        ),
      );
    }
  }
  return (
    <svg viewBox="-4 -26 132 102" className="mx-auto h-24 w-auto" aria-hidden>
      {cells}
      {kind === "error" && (
        <rect x="69" y="-18" width="18" height="18" rx="4" fill="var(--brand)" className="origin-center motion-safe:animate-[dat-bob_2.8s_ease-in-out_infinite]" style={{ transformBox: "fill-box" }} />
      )}
      {kind === "notFound" && <circle cx="62" cy="36" r="3" fill="var(--brand)" />}
    </svg>
  );
}
