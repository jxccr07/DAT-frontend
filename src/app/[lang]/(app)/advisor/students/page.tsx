import type { Metadata } from "next";
import { parseApiDate } from "@/lib/format";
import Link from "next/link";
import { Suspense } from "react";
import { BellRing, ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import clsx from "clsx";
import { format, getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { getAdvisorOverview, getAdvisorStudents, requireRole } from "@/lib/dal";
import { EmptyState, PageHeader, PageSkeleton, type Tone } from "@/components/ui/primitives";
import { count, pct } from "@/components/twin/twin-format";
import type { AdvisorStudentRow } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).advisor.title };
}

const FILTERS = ["all", "alerts", "risk", "behind"] as const;
type Filter = (typeof FILTERS)[number];

export default async function AdvisorStudentsPage({ searchParams }: PageProps<"/[lang]/advisor/students">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Students locale={locale} dict={dict} searchParams={searchParams} />
    </Suspense>
  );
}

async function Students({
  locale,
  dict,
  searchParams,
}: {
  locale: Locale;
  dict: Dictionary;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("advisor");
  const query = await searchParams;
  const filter: Filter = FILTERS.includes(query.filter as Filter) ? (query.filter as Filter) : "all";
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : "";
  const page = Math.max(1, Number(query.page) || 1);

  const [overview, students] = await Promise.all([getAdvisorOverview(), getAdvisorStudents(filter, q, page)]);
  const t = dict.advisor;
  const href = (params: Partial<{ filter: Filter; q: string; page: number }>) => {
    const next = new URLSearchParams();
    const merged = { filter, q, page: 1, ...params };
    if (merged.filter !== "all") next.set("filter", merged.filter);
    if (merged.q) next.set("q", merged.q);
    if (merged.page > 1) next.set("page", String(merged.page));
    const s = next.toString();
    return `/${locale}/advisor/students${s ? `?${s}` : ""}`;
  };
  const filterCount: Record<Filter, number> = {
    all: overview.counts.students,
    alerts: overview.counts.unseen_alerts,
    risk: overview.counts.critical,
    behind: overview.counts.behind,
  };

  return (
    <div className="stagger space-y-5">
      <PageHeader title={t.title} subtitle={t.studentsSubtitle} />

      <div className="space-y-3">
        <form action={`/${locale}/advisor/students`} className="relative" role="search">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <label htmlFor="advisor-q" className="sr-only">
            {t.search}
          </label>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="advisor-q" type="search" name="q" defaultValue={q} placeholder={t.search} className="input h-11 ps-10" />
        </form>
        <nav aria-label={t.title} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => (
            <Link
              key={f}
              href={href({ filter: f })}
              aria-current={filter === f ? "page" : undefined}
              className={clsx(
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-md border px-3 text-xs font-semibold whitespace-nowrap transition-colors",
                filter === f ? "border-transparent bg-navy text-navy-fg dark:bg-brand dark:text-brand-fg" : "border-line bg-surface text-muted hover:text-fg",
              )}
            >
              {t.filters[f]}
              <span className="font-medium">{count(filterCount[f], locale)}</span>
            </Link>
          ))}
        </nav>
      </div>

      {students.data.length === 0 ? (
        <div className="card">
          <EmptyState icon={Users} title={t.empty} />
        </div>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {students.data.map((s) => (
            <StudentRow key={s.id} s={s} locale={locale} t={t} />
          ))}
        </ul>
      )}

      {students.meta.last_page > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">{format(t.page, { a: students.meta.current_page, b: students.meta.last_page })}</span>
          <div className="flex gap-2">
            <PageLink href={href({ page: page - 1 })} disabled={page <= 1} label={t.prev} icon="prev" />
            <PageLink href={href({ page: page + 1 })} disabled={page >= students.meta.last_page} label={t.next} icon="next" />
          </div>
        </div>
      )}
    </div>
  );
}

function PageLink({ href, disabled, label, icon }: { href: string; disabled: boolean; label: string; icon: "prev" | "next" }) {
  const Icon = icon === "prev" ? ChevronLeft : ChevronRight;
  const content = (
    <>
      {icon === "prev" && <Icon className="size-4 rtl:rotate-180" aria-hidden />}
      {label}
      {icon === "next" && <Icon className="size-4 rtl:rotate-180" aria-hidden />}
    </>
  );
  return disabled ? (
    <span className="btn-outline h-11 sm:h-8 cursor-not-allowed px-3 text-xs opacity-50" aria-disabled>
      {content}
    </span>
  ) : (
    <Link href={href} className="btn-outline h-11 sm:h-8 px-3 text-xs">
      {content}
    </Link>
  );
}

/** Tier comes from the API: "critical" is relative (top 10% of this advisor's students), the rest from cohort risk. */
function riskLevel(tier: AdvisorStudentRow["tier"]): { tone: Tone; level: AdvisorStudentRow["tier"] } {
  const tones: Record<AdvisorStudentRow["tier"], Tone> = { critical: "bad", high: "warn", mid: "info", low: "ok", none: "neutral" };
  return { tone: tones[tier], level: tier };
}

/** Never claim certainty: anything from 95% up reads "over 95%". */
function riskText(risk: number, t: Dictionary["advisor"]) {
  return risk >= 0.95 ? t.riskOver : pct(risk);
}

const ringColor: Record<Tone, string> = {
  bad: "var(--bad)",
  warn: "var(--warn)",
  info: "var(--info)",
  ok: "var(--ok)",
  brand: "var(--brand)",
  neutral: "var(--muted)",
};

/** One student per row: risk as a ring, then the three numbers an advisor scans for. */
function StudentRow({ s, locale, t }: { s: AdvisorStudentRow; locale: Locale; t: Dictionary["advisor"] }) {
  const { tone, level } = riskLevel(s.tier);
  const share = s.risk == null ? 0 : Math.round(s.risk * 100);
  const lastContact = s.last_contact_at
    ? new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB", { dateStyle: "medium" }).format(parseApiDate(s.last_contact_at))
    : t.never;
  return (
    <li>
      <Link
        href={`/${locale}/advisor/students/${s.id}`}
        className="card lift flex items-center gap-3 p-3 hover:border-brand/40 sm:gap-4 sm:p-4"
      >
        <span className="flex w-14 shrink-0 flex-col items-center gap-1" title={s.risk == null ? undefined : riskText(s.risk, t)}>
          <span
            className="grid size-12 place-items-center rounded-full"
            style={{ background: `conic-gradient(${ringColor[tone]} ${share}%, var(--surface-2) 0)` }}
            aria-hidden
          >
            <span className="grid size-9 place-items-center rounded-full bg-surface text-[11px] font-bold" style={{ color: ringColor[tone] }} dir="ltr">
              {s.risk == null ? "—" : s.risk >= 0.95 ? ">95%" : pct(s.risk)}
            </span>
          </span>
          <span className="text-[11px] text-muted">{t.riskLabel[level]}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span dir="auto" className="truncate font-semibold">
              {s.full_name}
            </span>
            {s.unseen_alerts > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-bad-soft px-1.5 py-0.5 text-[11px] font-semibold text-bad">
                <BellRing className="size-3" aria-hidden />
                {s.unseen_alerts}
              </span>
            )}
          </span>
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
            <span>
              {t.colGpa} <b className="font-semibold text-fg">{s.gpa == null ? "—" : s.gpa.toFixed(2)}</b>
            </span>
            <span>
              {t.colGap} <b className="font-semibold text-fg">{s.gap_hours == null ? "—" : format(t.hoursShort, { h: s.gap_hours })}</b>
            </span>
            {s.term_no != null && <span>{format(t.termShort, { n: s.term_no })}</span>}
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            {t.colContact}: {lastContact}
          </span>
        </span>
        <ChevronLeft className="size-4 shrink-0 text-muted ltr:rotate-180" aria-hidden />
      </Link>
    </li>
  );
}
