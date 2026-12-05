import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BellRing, ChevronLeft, Mail, MessageCircle, Phone, TriangleAlert, Users } from "lucide-react";
import clsx from "clsx";
import { format, getDictionary, getLocale, type Dictionary, type Locale } from "@/i18n";
import { getAdvisorOverview, getBeforeDeadline, requireRole } from "@/lib/dal";
import { PageSkeleton } from "@/components/ui/primitives";
import { AttentionQueue, type QueueEntry } from "@/components/advising/attention-queue";
import { BeforeDeadline } from "@/components/advising/before-deadline";
import { CopyButton } from "@/components/advising/copy-chip";
import { count, pct } from "@/components/twin/twin-format";
import { CountUp } from "@/components/count-up";
import { richFormat } from "@/components/rich-format";
import { qty, type Units } from "@/i18n/plural";
import type { AdvisorOverview } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).advisor.todayTitle };
}

export default async function AdvisorTodayPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Today locale={locale} dict={dict} />
    </Suspense>
  );
}

/** "Today": only what needs the advisor now. The full student list and the inbox live on their own pages. */
async function Today({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const me = await requireRole("advisor");
  const [overview, deadline] = await Promise.all([getAdvisorOverview(), getBeforeDeadline().catch(() => null)]);
  const t = dict.advisor;
  const units = dict.common.units;
  const replies = overview.unread_replies.reduce((sum, r) => sum + r.count, 0);
  const daysLeft = deadline?.days_left ?? null;
  const today = new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const queue = buildQueue(overview, t, units);

  const kpis = [
    { label: t.kpiAlerts, value: overview.counts.unseen_alerts, icon: BellRing, tone: "bad", href: "#queue-title" },
    { label: t.kpiReplies, value: replies, icon: MessageCircle, tone: "brand", href: `/${locale}/advisor/messages` },
    { label: t.kpiCritical, value: overview.counts.critical, icon: TriangleAlert, tone: "warn", href: `/${locale}/advisor/students?filter=risk` },
    { label: t.contactStudents, value: overview.counts.students, icon: Users, tone: "ok", href: `/${locale}/advisor/students` },
  ] as const;
  const toneIcon = { bad: "bg-bad-soft text-bad", brand: "bg-brand-soft text-brand", warn: "bg-warn-soft text-warn", ok: "bg-ok-soft text-ok" } as const;

  return (
    <div className="stagger space-y-6">
      {/* A greeting and one sentence: who needs you today */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono">
            {today}
            {daysLeft != null && daysLeft >= 0 && (
              <span className="text-warn"> · {daysLeft === 0 ? t.deadlineChipToday : format(t.deadlineChip, { days: qty(units, "days", daysLeft) })}</span>
            )}
          </p>
          <h1 dir="auto" className="mt-1.5 text-2xl font-bold tracking-tight sm:text-[1.7rem]">
            {format(t.greeting, { name: me.full_name })}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {queue.length > 0 ? richFormat(t.attentionLead, { n: <b className="text-fg">{qty(units, "students", queue.length)}</b> }) : t.attentionNone}
          </p>
        </div>
        {/* Your own contact details, one tap to copy */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {me.email && (
            <span className="inline-flex items-center gap-1">
              <Mail className="size-3.5" aria-hidden />
              <bdi>{me.email}</bdi>
              <CopyButton value={me.email} label={t.copyValue} copiedLabel={t.copiedValue} />
            </span>
          )}
          {me.phone_number && (
            <span className="inline-flex items-center gap-1">
              <Phone className="size-3.5" aria-hidden />
              <bdi>{me.phone_number}</bdi>
              <CopyButton value={me.phone_number} label={t.copyValue} copiedLabel={t.copiedValue} />
            </span>
          )}
        </div>
      </header>

      {/* Four numbers, each a shortcut to where it is handled */}
      <ul className="bp grid grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
        {kpis.map(({ label, value, icon: Icon, tone, href }, i) => (
          <li key={label} className="contents">
          <Link
            href={href}
            className={clsx(
              "flex flex-col gap-2 p-4 transition-colors duration-300 hover:bg-brand-soft/40 sm:p-5",
              i % 2 === 1 && "border-s border-line",
              i >= 2 && "max-lg:border-t max-lg:border-line",
              i === 2 && "lg:border-s lg:border-line",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="label-mono truncate">
                {String(i + 1).padStart(2, "0")} · {label}
              </span>
              <span className={clsx("grid size-7 shrink-0 place-items-center rounded-md", toneIcon[tone])}>
                <Icon className="size-3.5" aria-hidden />
              </span>
            </span>
            <span className="block text-3xl leading-none font-bold tracking-tight tabular-nums">
              <CountUp value={value} />
            </span>
          </Link>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] [&>*]:min-w-0">
        <div className="space-y-6">
          <AttentionQueue entries={queue} locale={locale} t={t} errors={dict.errors} />
          {deadline && <BeforeDeadline list={deadline} advisorName={overview.advisor.full_name} locale={locale} t={t} errors={dict.errors} units={units} />}
        </div>

        <aside className="space-y-6">
          {/* The week in four numbers */}
          <section className="card overflow-hidden">
            <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-semibold">
              <span className="marker bg-ok" aria-hidden />
              {t.week.title}
            </h2>
            <div className="grid grid-cols-2">
              {(
                [
                  [t.week.views, overview.week.views, "text-fg"],
                  [t.week.kept, overview.week.kept, "text-ok"],
                  [t.week.contacted, overview.week.contacted, "text-fg"],
                  [t.week.alerts, overview.week.alerts, "text-fg"],
                ] as const
              ).map(([label, value, tone], i) => (
                <div key={label} className={clsx("px-4 py-3", i % 2 === 0 && "border-e border-line", i >= 2 && "border-t border-line")}>
                  <b className={clsx("block text-2xl tracking-tight tabular-nums", tone)}>
                    <CountUp value={value} />
                  </b>
                  <span className="label-mono">{label}</span>
                </div>
              ))}
            </div>
            {overview.week.views > 0 && (
              <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
                {format(t.weekKeptOf, { a: count(overview.week.kept, locale), b: count(overview.week.views, locale) })}
              </p>
            )}
          </section>

          <Link href={`/${locale}/advisor/students`} className="card lift flex items-center gap-3 p-4 hover:border-brand/40">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft">
              <Users className="size-5 text-brand" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">{t.allStudents}</span>
              <span className="text-xs text-muted">{format(t.allStudentsHint, { n: count(overview.counts.students, locale) })}</span>
            </span>
            <ChevronLeft className="size-4 text-muted ltr:rotate-180" aria-hidden />
          </Link>
        </aside>
      </div>
    </div>
  );
}

/**
 * One row per student from everything that asks for the advisor: unseen decision alerts and meeting
 * requests, unread replies, then this week's priorities. Decisions first, newest first.
 */
function buildQueue(overview: AdvisorOverview, t: Dictionary["advisor"], units: Units): QueueEntry[] {
  const q = t.queue;
  const capped = (v: number) => (v >= 0.955 ? t.riskOver : pct(v));
  const byId = new Map<number, QueueEntry & { rank: number }>();
  const entry = (id: number, name: string, rank: number) => {
    let e = byId.get(id);
    if (!e) byId.set(id, (e = { id, name, tags: [], line: "", at: null, facts: [], alertIds: [], rank }));
    e.rank = Math.min(e.rank, rank);
    return e;
  };
  const tag = (e: QueueEntry, kind: QueueEntry["tags"][number]["kind"], n = 1) => {
    const g = e.tags.find((x) => x.kind === kind);
    if (g) g.n += n;
    else e.tags.push({ kind, n });
  };

  for (const a of overview.alerts.filter((x) => x.seen_at === null)) {
    const meeting = a.type === "meeting_request";
    const e = entry(a.student.id, a.student.full_name, meeting ? 2 : 0);
    tag(e, meeting ? "meet" : "drop");
    e.alertIds.push(a.id);
    if (!e.at || a.created_at > e.at) e.at = a.created_at;
    const text = meeting ? (a.course ? format(t.alertRequest, { course: a.course.name }) : t.alertRequestNoCourse) : format(t.alertDrop, { course: a.course?.name ?? "—" });
    e.line = e.line ? `${e.line} · ${text}` : text;
    const h = a.details?.headline;
    if (h && e.facts.length === 0) {
      e.facts.push({ tone: "bad", value: capped(h.delayed_with), label: q.factDropped }, { tone: "ok", value: capped(h.delayed_without), label: q.factKept });
    }
    if (a.details?.below_min && !e.facts.some((f) => f.label === q.factHoursAfter)) {
      e.facts.push({ tone: "muted", value: qty(units, "hours", a.details.hours_after), label: q.factHoursAfter });
    }
  }
  for (const r of overview.unread_replies) {
    const e = entry(r.id, r.full_name, 1);
    tag(e, "reply", r.count);
    e.line = e.line ? `${e.line} · ${q.replyLine}` : q.replyLine;
    if (!e.at || r.last_at > e.at) e.at = r.last_at;
  }
  for (const p of overview.priorities) {
    if (byId.has(p.id)) continue;
    const e = entry(p.id, p.full_name, 3);
    tag(e, "priority");
    e.line = p.reasons
      .map((r) =>
        r.code === "reply"
          ? t.priorityReason.reply
          : r.code === "alert"
            ? t.priorityReason.alert
            : r.code === "below_min"
              ? format(t.priorityReason.below_min, { hours: qty(units, "hours", r.hours), min: qty(units, "hours", r.min) })
              : r.code === "failed"
                ? format(t.priorityReason.failed, { count: r.count })
                : format(t.priorityReason.behind, { hours: qty(units, "hours", r.hours) }),
      )
      .join(" · ");
  }
  return [...byId.values()]
    .sort((a, b) => a.rank - b.rank || (b.at ?? "").localeCompare(a.at ?? ""))
    .map((e) => ({ id: e.id, name: e.name, tags: e.tags, line: e.line, at: e.at, facts: e.facts, alertIds: e.alertIds }));
}
