import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { getDictionary } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).advisor.inboxTitle };
}

/** Wide screens: shown beside the list until a conversation is picked. */
export default async function PickConversation() {
  const t = (await getDictionary()).advisor;
  return (
    <div className="grid h-full place-items-center bg-[radial-gradient(var(--line)_1px,transparent_1px)] [background-size:18px_18px] p-8 text-center">
      <div className="max-w-xs space-y-3">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
          <MessageCircle className="size-8" aria-hidden />
        </span>
        <p className="text-lg font-bold">{t.chatPickTitle}</p>
        <p className="text-sm leading-6 text-muted">{t.chatPickBody}</p>
      </div>
    </div>
  );
}
