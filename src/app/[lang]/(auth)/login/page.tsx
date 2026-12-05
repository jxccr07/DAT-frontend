import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/i18n";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.auth.title };
}

export default async function LoginPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  return (
    <>
      <section>
        <p className="label-mono mb-3">{dict.auth.hero.studentLabel}</p>
        <h1 className="text-3xl font-bold tracking-tight">{dict.auth.title}</h1>
        <p className="mt-2 mb-7 text-sm leading-6 text-muted">{dict.auth.subtitle}</p>
        <Suspense>
          <LoginForm locale={locale} dict={{ auth: dict.auth, errors: dict.errors }} />
        </Suspense>
      </section>

      <p className="mt-8 border-t border-dashed border-line-2 pt-5 text-sm text-muted">
        {dict.auth.advisorQuestion}{" "}
        <Link href={`/${locale}/advisor-login`} className="font-semibold text-brand hover:underline">
          {dict.auth.advisorCta}
        </Link>
      </p>
    </>
  );
}
