"use client";

import { useEffect } from "react";

/**
 * Scrolls to `#id` when the URL asks for it. The browser's own jump happens before
 * streamed content arrives, so a link like "/students/12#conversation" would stay at the top.
 */
export function ScrollToHash({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
