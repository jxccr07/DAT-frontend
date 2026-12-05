"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, ClipboardList, GraduationCap, Home, Info, LayoutDashboard, MessageCircle, Users } from "lucide-react";
import clsx from "clsx";
import type { Dictionary, Locale } from "@/i18n/types";

// Task-based navigation (what students come to do), same order everywhere.
type Item = { key: keyof Dictionary["nav"]; href: string; icon: typeof Home; exact?: boolean };

const studentItems: Item[] = [
  { key: "dashboard", href: "dashboard", icon: Home },
  { key: "schedule", href: "schedule", icon: CalendarDays },
  { key: "registration", href: "registration", icon: ClipboardList },
  { key: "plan", href: "plan", icon: BookOpen },
  { key: "grades", href: "grades", icon: GraduationCap },
];

// Desktop has room for "How the twin works" too; the phone bar keeps the five tasks.
const studentDesktopItems: Item[] = [...studentItems, { key: "twin", href: "twin", icon: Info }];

// "Today" is only the advisor home; a student's file belongs to "My students".
const advisorItems: Item[] = [
  { key: "today", href: "advisor", icon: LayoutDashboard, exact: true },
  { key: "advisor", href: "advisor/students", icon: Users },
  { key: "messages", href: "advisor/messages", icon: MessageCircle },
  { key: "twin", href: "twin", icon: Info },
];

export type Role = "student" | "advisor";

/** Every page a role can open (for the quick search). */
export const pageItems = (role: Role) => (role === "advisor" ? advisorItems : [...studentDesktopItems, { key: "messages", href: "messages", icon: MessageCircle } as Item, { key: "profile", href: "profile", icon: Home } as Item]);
const itemsFor = (role: Role) => (role === "advisor" ? advisorItems : studentItems);

type NavLabels = Dictionary["nav"];

function useActive(locale: Locale) {
  const pathname = usePathname();
  return ({ href, exact }: Item) => pathname === `/${locale}/${href}` || (!exact && pathname.startsWith(`/${locale}/${href}/`));
}

/** Desktop: flat tabs in the header; the current page is blue with a line under it. */
export function HeaderNav({ locale, labels, role = "student" }: { locale: Locale; labels: NavLabels; role?: Role }) {
  const isActive = useActive(locale);
  const items = role === "advisor" ? advisorItems : studentDesktopItems;
  return (
    <nav aria-label={labels.mainNav} className="hidden self-stretch lg:flex">
      <ul className="flex items-stretch gap-1">
        {items.map((item) => {
          const { key, href, icon: Icon } = item;
          const active = isActive(item);
          return (
            <li key={key} className="flex">
              <Link
                href={`/${locale}/${href}`}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex items-center gap-1.5 px-2.5 text-[13px] whitespace-nowrap transition-colors duration-200 xl:px-3 xl:text-sm",
                  active ? "font-semibold text-white" : "font-medium text-white/65 hover:text-white",
                )}
              >
                <Icon className="hidden size-4 shrink-0 2xl:block" aria-hidden />
                {key === "twin" ? (
                  <>
                    <span className="2xl:hidden">{labels.twinShort}</span>
                    <span className="hidden 2xl:inline">{labels.twin}</span>
                  </>
                ) : (
                  labels[key]
                )}
                <span
                  aria-hidden
                  className={clsx(
                    "absolute inset-x-2.5 bottom-0 h-[3px] bg-[#8fb0ff] transition-[opacity,transform] duration-200 xl:inset-x-3",
                    active ? "scale-x-100 opacity-100" : "scale-x-50 opacity-0",
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Phones and tablets: a bar docked to the bottom edge; the current page gets a line on top and a blue icon. */
export function MobileTabBar({ locale, labels, role = "student" }: { locale: Locale; labels: NavLabels; role?: Role }) {
  const isActive = useActive(locale);
  const items = itemsFor(role);
  return (
    <nav
      aria-label={labels.mainNav}
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className={clsx("grid", { 5: "grid-cols-5", 4: "grid-cols-4", 3: "grid-cols-3", 2: "grid-cols-2" }[items.length] ?? "grid-cols-5")}>
        {items.map((item) => {
          const { key, href, icon: Icon } = item;
          const active = isActive(item);
          return (
            <li key={key} className="min-w-0">
              <Link
                href={`/${locale}/${href}`}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex min-h-14 flex-col items-center justify-center gap-1 pt-1.5 pb-1 text-[11px] transition-colors duration-200",
                  active ? "font-semibold text-brand" : "font-medium text-muted hover:text-fg",
                )}
              >
                <span
                  aria-hidden
                  className={clsx("absolute inset-x-5 top-0 h-0.5 bg-brand transition-opacity duration-200", active ? "opacity-100" : "opacity-0")}
                />
                <Icon className="size-5" aria-hidden />
                <span className="max-w-full truncate px-1">{key === "grades" ? labels.gradesShort : key === "twin" ? labels.twinShort : labels[key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
