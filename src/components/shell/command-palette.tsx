"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Languages, Loader2, Moon, Search } from "lucide-react";
import clsx from "clsx";
import type { Dictionary, Locale } from "@/i18n/types";
import { searchStudentsAction } from "@/lib/actions";
import { toggleTheme } from "@/components/theme";
import { avatarTone, initialOf } from "@/components/advising/chat/avatar";
import { pageItems, type Role } from "./nav";

type Entry = { group: string; label: string; hint?: string; tier?: string; icon?: React.ReactNode; href?: string; act?: "theme" | "language" };

const tierTone: Record<string, string> = { critical: "bg-bad-soft text-bad", high: "bg-warn-soft text-warn" };

/**
 * Ctrl+K / ⌘K anywhere in the portal: jump to a page, flip the theme or the language,
 * and (for advisors) open a student's file by typing their name or number.
 */
export function CommandPalette({ locale, role, t, nav }: { locale: Locale; role: Role; t: Dictionary["palette"]; nav: Dictionary["nav"] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);
  const [students, setStudents] = useState<{ id: number; full_name: string; student_id: string; tier: string }[]>([]);
  const [searching, startSearch] = useTransition();

  const open = () => {
    setQuery("");
    setSel(0);
    setStudents([]);
    ref.current?.showModal();
  };
  const close = () => ref.current?.close();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (ref.current?.open) close();
        else open();
      }
    };
    const onOpen = () => open();
    addEventListener("keydown", onKey);
    addEventListener("dat:palette", onOpen);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("dat:palette", onOpen);
    };
  }, []);

  // Advisors: look up their students as they type (debounced).
  useEffect(() => {
    if (role !== "advisor" || query.trim().length < 2) return;
    const id = setTimeout(
      () =>
        startSearch(async () => {
          const result = await searchStudentsAction(query, locale);
          setStudents(result.ok && result.data ? result.data : []);
          setSel(0);
        }),
      220,
    );
    return () => clearTimeout(id);
  }, [query, role, locale]);

  const run = (entry: Entry) => {
    close();
    if (entry.act === "theme") toggleTheme();
    else if (entry.act === "language") router.push(location.pathname.replace(/^\/(ar|en)/, `/${locale === "ar" ? "en" : "ar"}`) + location.search);
    else if (entry.href) router.push(entry.href);
  };

  const q = query.trim().toLowerCase();
  const match = (text: string) => !q || text.toLowerCase().includes(q);
  const entries: Entry[] = [];
  if (role === "advisor" && q.length >= 2)
    for (const s of students)
      entries.push({
        group: t.students,
        label: s.full_name,
        hint: t.tiers[s.tier as keyof typeof t.tiers] || undefined,
        tier: s.tier,
        icon: <span className={clsx("grid size-7 place-items-center rounded-full text-xs font-bold", avatarTone(s.full_name))}>{initialOf(s.full_name)}</span>,
        href: `/${locale}/advisor/students/${s.id}`,
      });
  for (const item of pageItems(role))
    if (match(nav[item.key])) entries.push({ group: t.pages, label: nav[item.key], icon: <item.icon className="size-4 text-muted" />, href: `/${locale}/${item.href}` });
  if (match(t.theme)) entries.push({ group: t.actions, label: t.theme, icon: <Moon className="size-4 text-muted" />, act: "theme" });
  if (match(t.language)) entries.push({ group: t.actions, label: t.language, icon: <Languages className="size-4 text-muted" />, act: "language" });

  const active = Math.min(sel, Math.max(0, entries.length - 1));
  let lastGroup = "";

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={t.open}
        title={`${t.open} (Ctrl+K)`}
        className="grid size-9 place-items-center rounded-md text-white/80 transition-colors duration-200 hover:bg-white/10 hover:text-white"
      >
        <Search className="size-[18px]" aria-hidden />
      </button>

      <dialog
        ref={ref}
        aria-label={t.open}
        onClose={() => setQuery("")}
        onClick={(e) => e.target === ref.current && close()}
        className="mx-auto mt-[12vh] w-[min(36rem,calc(100%-2rem))] overflow-hidden rounded-lg border border-line bg-surface p-0 text-fg shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] backdrop:bg-navy/50 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          {searching ? <Loader2 className="size-4 animate-spin text-muted" aria-hidden /> : <Search className="size-4 text-muted" aria-hidden />}
          <input
            ref={input}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSel(0);
              if (e.target.value.trim().length < 2) setStudents([]);
            }}
            onKeyDown={(e) => {
              const n = Math.max(1, entries.length);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((active + 1) % n);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((active - 1 + n) % n);
              } else if (e.key === "Enter" && entries[active]) {
                e.preventDefault();
                run(entries[active]);
              }
            }}
            placeholder={role === "advisor" ? t.placeholderAdvisor : t.placeholder}
            aria-label={t.open}
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={entries[active] ? `palette-${active}` : undefined}
            dir="auto"
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
          <kbd className="label-mono rounded border border-line px-1.5" dir="ltr">
            Esc
          </kbd>
        </div>
        <ul id="palette-list" role="listbox" className="max-h-80 overflow-y-auto p-1.5">
          {entries.length === 0 && <li className="p-6 text-center text-sm text-muted">{searching ? t.searching : t.empty}</li>}
          {entries.map((entry, i) => {
            const header = entry.group !== lastGroup;
            lastGroup = entry.group;
            return (
              <li key={`${entry.group}-${entry.label}-${i}`} role="presentation">
                {header && <p className="label-mono px-2.5 pt-2.5 pb-1">{entry.group}</p>}
                <div
                  id={`palette-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setSel(i)}
                  onClick={() => run(entry)}
                  className={clsx("flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm", i === active && "bg-brand-soft")}
                >
                  {entry.icon}
                  <span dir="auto" className="flex-1 truncate">
                    {entry.label}
                  </span>
                  {entry.hint && <span className={clsx("rounded px-1.5 text-[11px] font-semibold", tierTone[entry.tier ?? ""] ?? "bg-surface-2 text-muted")}>{entry.hint}</span>}
                  {i === active && (
                    <kbd className="inline-grid h-5 place-items-center rounded border border-line border-b-2 bg-surface px-1" aria-hidden>
                      <CornerDownLeft className="size-3 text-muted rtl:-scale-x-100" />
                    </kbd>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {/* Keyboard help: each key as a key cap, then what it does */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line bg-surface-2/50 px-4 py-2.5 text-xs text-muted" aria-hidden>
          {[
            { keys: ["↑", "↓"], label: t.hintMove },
            { keys: ["Enter"], label: t.hintOpen },
            { keys: ["Esc"], label: t.hintClose },
          ].map((h) => (
            <span key={h.label} className="flex items-center gap-1.5">
              <span className="flex gap-1" dir="ltr">
                {h.keys.map((k) => (
                  <kbd key={k} className="inline-grid h-5 min-w-5 place-items-center rounded border border-line border-b-2 bg-surface px-1 font-mono text-[10px] leading-none font-semibold text-fg">
                    {k}
                  </kbd>
                ))}
              </span>
              {h.label}
            </span>
          ))}
        </div>
      </dialog>
    </>
  );
}
