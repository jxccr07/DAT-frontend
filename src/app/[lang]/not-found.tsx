"use client";

import { useParams } from "next/navigation";
import { ErrorScreen } from "@/components/error-screen";

export default function NotFound() {
  const { lang } = useParams<{ lang?: string }>();
  return <ErrorScreen kind="notFound" locale={lang} />;
}
