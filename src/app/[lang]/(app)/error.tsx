"use client";

import { useParams } from "next/navigation";
import { ErrorScreen } from "@/components/error-screen";

export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { lang } = useParams<{ lang: string }>();
  return <ErrorScreen kind="error" locale={lang} error={error} onRetry={retry} />;
}
