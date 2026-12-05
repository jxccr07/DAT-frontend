import { getDictionary, getLocale } from "@/i18n";
import { LanguageSwitch } from "@/components/language-switch";
import { ThemeToggle } from "@/components/theme";
import { AsciiMark } from "@/components/auth/ascii-mark";

/**
 * Sign-in screens: one dark page. The DAT mark, set in type, fills the top and answers the pointer;
 * the field of symbols runs behind everything; the form sits in the middle on a glass panel.
 * Light and dark both: the canvas reads the theme on every frame.
 */
export default async function AuthLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.auth.hero;

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[radial-gradient(90%_60%_at_50%_18%,#ffffff_0%,#eef2fa_55%,#e2e8f3_100%)] text-fg dark:bg-[radial-gradient(90%_60%_at_50%_18%,#16264a_0%,#0d1830_55%,#080f1f_100%)]">
      <AsciiMark className="absolute inset-0 -z-10 h-full w-full" />

      <div className="flex items-center justify-between px-5 pt-5 sm:px-8">
        <p className="label-mono">{t.fig}</p>
        <div className="flex items-center gap-1">
          <LanguageSwitch
            locale={locale}
            label={dict.common.language}
            title={dict.common.switchLanguage}
            className="text-muted hover:bg-fg/5 hover:text-fg"
          />
          <ThemeToggle labels={dict.common.theme} className="text-muted hover:bg-fg/5 hover:text-fg" />
        </div>
      </div>

      <main id="main" className="flex flex-1 flex-col items-center px-5 pb-10 sm:px-8">
        {/* Where the mark is drawn (by the canvas behind); the page's name for screen readers */}
        <div data-mark-slot className="pointer-events-none mt-2 h-[clamp(7.5rem,24vw,13.5rem)] w-full max-w-[34rem] sm:mt-6" aria-hidden />
        <p className="sr-only">{dict.meta.title}</p>
        <p className="mt-5 mb-7 text-center text-lg font-semibold tracking-tight sm:text-xl">
          {t.title} <span className="text-muted">{t.titleMuted}</span>
        </p>

        <div className="stagger w-full max-w-[27rem] rounded-xl border border-line bg-surface/80 p-6 shadow-[0_40px_120px_-50px_rgb(30_47_82/0.45)] backdrop-blur-md dark:border-white/10 dark:bg-[#0b1427]/75 dark:shadow-[0_40px_120px_-40px_rgb(0_0_0/0.9)] has-[[data-wide]]:max-w-2xl sm:p-8">
          {children}
        </div>

        <p className="label-mono mt-6 flex items-center gap-2">
          <span className="size-1.5 animate-pulse rounded-full bg-brand" aria-hidden />
          {t.hint}
        </p>
      </main>
    </div>
  );
}
