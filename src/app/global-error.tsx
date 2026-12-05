"use client";

import { ThemeScript } from "@/components/theme";
import { ErrorScreen } from "@/components/error-screen";
import { plex, plexArabic, plexMono } from "./fonts";
import "./globals.css";

/** Last-resort screen when even the root layout fails. It replaces <html>, so it brings its own. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const locale = typeof window !== "undefined" && window.location.pathname.startsWith("/en") ? "en" : "ar";
  return (
    <html lang={locale} dir={locale === "en" ? "ltr" : "rtl"} className={`${plexArabic.variable} ${plex.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh">
        <ErrorScreen kind="error" locale={locale} error={error} />
      </body>
    </html>
  );
}
