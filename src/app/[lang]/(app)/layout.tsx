import { Suspense } from "react";
import Link from "next/link";
import { format, getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { MessageCircle } from "lucide-react";
import { getMe } from "@/lib/dal";
import { DatMark } from "@/components/dat-mark";
import { ThemeToggle } from "@/components/theme";
import { LanguageSwitch } from "@/components/language-switch";
import { HeaderNav, MobileTabBar } from "@/components/shell/nav";
import { UserMenu } from "@/components/shell/user-menu";
import { CommandPalette } from "@/components/shell/command-palette";
import { SessionWatch } from "@/components/shell/session-watch";
import { ScrollTop } from "@/components/scroll-top";
import { LiveRefresh } from "@/components/live-refresh";

export default async function AppLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollTop />
      <LiveRefresh every={60000} polite />
      <header className="no-print sticky top-0 z-30 bg-[linear-gradient(100deg,#15223f_0%,#1e2f52_45%,#28427e_100%)] text-white shadow-[inset_0_-1px_0_rgb(255_255_255/0.08),0_10px_30px_-18px_rgb(21_34_63/0.8)] dark:border-b dark:border-line dark:bg-none dark:bg-navy dark:shadow-none [&_:focus-visible]:outline-white">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:gap-4 lg:px-6 xl:gap-6 xl:px-8">
          <Link href={`/${locale}`} className="flex shrink-0 items-center gap-3" aria-label={dict.common.homeLink}>
            <DatMark onDark loadingIndicator title={dict.meta.title} className="h-7 w-auto" />
            <span className="hidden h-6 w-px bg-white/20 sm:block lg:hidden xl:block" aria-hidden />
            <Suspense fallback={<span className="hidden text-sm leading-tight font-semibold text-white/90 sm:block lg:hidden xl:block">{dict.common.portal}</span>}>
              <PortalLabel dict={dict} />
            </Suspense>
          </Link>

          <Suspense fallback={<div className="hidden flex-1 lg:block" />}>
            <RoleNav locale={locale} dict={dict} placement="header" />
          </Suspense>

          <div className="ms-auto flex items-center gap-1">
            <LanguageSwitch
              locale={locale}
              label={dict.common.language}
              title={dict.common.switchLanguage}
              className="text-white/80 hover:bg-white/10 hover:text-white"
            />
            <ThemeToggle labels={dict.common.theme} className="text-white/80 hover:bg-white/10 hover:text-white" />
            <span className="mx-1 h-6 w-px bg-white/15" aria-hidden />
            <Suspense fallback={<span className="size-9 animate-pulse rounded-full bg-white/10" />}>
              <HeaderUser locale={locale} dict={dict} />
            </Suspense>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
        {children}
      </main>

      <Suspense fallback={null}>
        <RoleNav locale={locale} dict={dict} placement="mobile" />
      </Suspense>
    </div>
  );
}

async function HeaderUser({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const me = await getMe();
  return (
    <>
      <CommandPalette locale={locale} role={me.role} t={dict.palette} nav={dict.nav} />
      <SessionWatch locale={locale} role={me.role} t={dict.session} />
      {me.role === "student" && (
        <Link
          href={`/${locale}/messages`}
          className="relative inline-grid size-9 place-items-center rounded-md text-white/80 transition-colors duration-200 hover:bg-white/10 hover:text-white"
          aria-label={me.unread_messages > 0 ? `${dict.messages.bell} · ${format(dict.messages.unread, { n: me.unread_messages })}` : dict.messages.bell}
          title={dict.messages.bell}
        >
          <MessageCircle className="size-[18px]" aria-hidden />
          {me.unread_messages > 0 && (
            <span className="absolute -end-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-[10px] leading-none font-bold text-white ring-2 ring-[#1e2f52] dark:ring-navy">
              {me.unread_messages}
            </span>
          )}
        </Link>
      )}
      <UserMenu
      locale={locale}
      name={me.full_name}
      studentId={me.student_id}
      labels={{ ...dict.nav, cancel: dict.common.cancel }}
      role={me.role}
    />
    </>
  );
}

async function RoleNav({ locale, dict, placement }: { locale: Locale; dict: Dictionary; placement: "header" | "mobile" }) {
  const me = await getMe();
  return placement === "header" ? (
    <HeaderNav locale={locale} labels={dict.nav} role={me.role} />
  ) : (
    <MobileTabBar locale={locale} labels={dict.nav} role={me.role} />
  );
}

async function PortalLabel({ dict }: { dict: Dictionary }) {
  const me = await getMe();
  return (
    <span className="hidden text-sm leading-tight font-semibold text-white/90 sm:block lg:hidden xl:block">
      {me.role === "advisor" ? dict.common.advisorPortal : dict.common.portal}
    </span>
  );
}
