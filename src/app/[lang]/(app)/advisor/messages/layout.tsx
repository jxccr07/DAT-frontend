import { Suspense } from "react";
import { LiveRefresh } from "@/components/live-refresh";
import { getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { getAdvisorConversations, requireRole } from "@/lib/dal";
import { PageSkeleton } from "@/components/ui/primitives";
import { ChatShell } from "@/components/advising/chat/chat-shell";

/** The list stays mounted while the advisor moves between conversations. */
export default async function MessagesLayout({ children }: LayoutProps<"/[lang]/advisor/messages">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Shell locale={locale} dict={dict}>
        {children}
      </Shell>
    </Suspense>
  );
}

async function Shell({ locale, dict, children }: { locale: Locale; dict: Dictionary; children: React.ReactNode }) {
  await requireRole("advisor");
  const conversations = await getAdvisorConversations();
  return (
    <div className="space-y-4">
      <LiveRefresh every={8000} />
      <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight">
        <span className="marker" aria-hidden />
        {dict.advisor.inboxTitle}
      </h1>
      <ChatShell conversations={conversations} locale={locale} t={dict.advisor}>
        {children}
      </ChatShell>
    </div>
  );
}
