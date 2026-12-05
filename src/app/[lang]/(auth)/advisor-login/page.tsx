import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/i18n";
import { LoginForm } from "../login/login-form";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.auth.advisorTitle };
}

/** Advisors have their own sign-in page; the demo here hands out advisor accounts only. */
export default async function AdvisorLoginPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  return (
    <>
      <section>
        <p className="label-mono mb-3">{dict.auth.hero.advisorLabel}</p>
        <h1 className="text-3xl font-bold tracking-tight">{dict.auth.advisorTitle}</h1>
        <p className="mt-2 mb-7 text-sm leading-6 text-muted">{dict.auth.advisorSubtitle}</p>
        <Suspense>
          <LoginForm locale={locale} dict={{ auth: dict.auth, errors: dict.errors }} portal="advisor" />
        </Suspense>
      </section>

      <p className="mt-8 border-t border-dashed border-line-2 pt-5 text-sm text-muted">
        {dict.auth.studentQuestion}{" "}
        <Link href={`/${locale}/login`} className="font-semibold text-brand hover:underline">
          {dict.auth.studentCta}
        </Link>
      </p>
    </>
  );
}
