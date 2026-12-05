"use client";

import { useParams } from "next/navigation";
import { ErrorScreen } from "@/components/error-screen";

/** Errors on pages outside the signed-in area (sign-in, terms). */
export default function LangError({ error }: { error: Error & { digest?: string } }) {
  const { lang } = useParams<{ lang: string }>();
  return <ErrorScreen kind="error" locale={lang} error={error} />;
}
