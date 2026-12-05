import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { Suspense } from "react";
import { format, getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { ApiError } from "@/lib/api";
import { getAdvisorStudent, requireRole } from "@/lib/dal";
import { qty } from "@/i18n/plural";
import { Skeleton } from "@/components/ui/primitives";
import { ChatPane } from "@/components/advising/chat/chat-pane";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).advisor.inboxTitle };
}

export default async function ConversationPage({ params }: PageProps<"/[lang]/advisor/messages/[id]">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense
      fallback={
        <div className="space-y-3 p-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="ms-auto h-14 w-2/3" />
          <Skeleton className="h-14 w-1/2" />
        </div>
      }
    >
      <Conversation locale={locale} dict={dict} params={params} />
    </Suspense>
  );
}

async function Conversation({ locale, dict, params }: { locale: Locale; dict: Dictionary; params: Promise<{ id: string }> }) {
  const me = await requireRole("advisor");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  // Same source as the student file: only the advisor's own students, and opening it marks replies read.
  const file = await getAdvisorStudent(id).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const p = file.twin.profile;
  const t = dict.advisor;
  const standing = p
    ? p.lane === "on"
      ? { tone: "ok" as const, label: t.standing.onTrack }
      : { tone: p.lane === "behind" ? ("bad" as const) : ("warn" as const), label: format(t.standing.behindBy, { h: qty(dict.common.units, "hours", p.gap_hours) }) }
    : null;

  return (
    <ChatPane
      key={id}
      viewer="advisor"
      ownerId={me.id}
      studentId={id}
      peer={{ name: file.student.full_name, chip: standing }}
      backHref={`/${locale}/advisor/messages`}
      headerAction={
        <Link href={`/${locale}/advisor/students/${id}`} className="btn-outline h-9 rounded-full px-3 text-xs">
          <FileText className="size-3.5" aria-hidden />
          <span className="max-sm:sr-only">{t.chatOpenFile}</span>
        </Link>
      }
      messages={file.messages}
      locale={locale}
      t={t}
      m={dict.messages}
      errors={dict.errors}
    />
  );
}
