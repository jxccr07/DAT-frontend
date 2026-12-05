"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a page current without a reload: re-asks the server every `every` ms while the tab is
 * visible, and at once when the visitor comes back to it. Client state (a half-typed message,
 * an open row) survives a refresh. With `polite`, a tick is skipped while the visitor is typing
 * or a dialog is open, so nothing moves under their hands.
 */
export function LiveRefresh({ every, polite = false }: { every: number; polite?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const busy = () => {
      if (!polite) return false;
      const el = document.activeElement;
      return !!document.querySelector("dialog[open]") || (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)));
    };
    const tick = () => {
      if (document.visibilityState === "visible" && !busy()) router.refresh();
    };
    const id = setInterval(tick, every);
    const onShow = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [every, polite, router]);
  return null;
}
