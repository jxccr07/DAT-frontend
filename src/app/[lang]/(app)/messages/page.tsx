import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/live-refresh";
import { Mail, UserRoundX } from "lucide-react";
import { getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { getMessages, requireRole } from "@/lib/dal";
import { EmptyState, PageSkeleton } from "@/components/ui/primitives";
import { RefreshOnce } from "@/components/advising/refresh-once";
import { ChatPane } from "@/components/advising/chat/chat-pane";
import { CopyButton } from "@/components/advising/copy-chip";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).messages.title };
}

/** The student's conversation with their academic advisor, as a chat. Opening it marks the advisor's messages as read. */
export default async function MessagesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Messages locale={locale} dict={dict} />
    </Suspense>
  );
}

async function Messages({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const me = await requireRole("student");
  const thread = await getMessages();
  const t = dict.messages;
  const a = dict.advisor;
  // Were any of the advisor's messages unread before this visit? (The API marked them read just now.)
  const hadUnread = thread.messages.some((m) => m.sender === "advisor" && m.read_at === null);
  const advisor = thread.advisor;

  return (
    <div className="space-y-4">
      <RefreshOnce when={hadUnread} />
      <LiveRefresh every={8000} />
      <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight">
        <span className="marker" aria-hidden />
        {t.title}
      </h1>

      {advisor ? (
        <div className="card flex h-[calc(100dvh-14rem-env(safe-area-inset-bottom))] min-h-[28rem] flex-col overflow-hidden lg:h-[calc(100dvh-11rem)]">
          <ChatPane
            viewer="student"
            ownerId={me.id}
            peer={{ name: advisor.full_name, subtitle: [a.chatYourAdvisor, advisor.department].filter(Boolean).join(" · ") }}
            headerAction={
              advisor.email && (
                <span className="flex items-center gap-0.5">
                  <a
                    href={`mailto:${advisor.email}`}
                    className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                    title={`${a.chatEmailAdvisor}: ${advisor.email}`}
                    aria-label={`${a.chatEmailAdvisor}: ${advisor.email}`}
                  >
                    <Mail className="size-4" aria-hidden />
                  </a>
                  <CopyButton value={advisor.email} label={t.copyEmail} copiedLabel={t.copied} />
                </span>
              )
            }
            messages={thread.messages}
            locale={locale}
            t={a}
            m={t}
            errors={dict.errors}
          />
        </div>
      ) : (
        <div className="card">
          <EmptyState icon={UserRoundX} title={t.noAdvisor} />
        </div>
      )}
    </div>
  );
}
