"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CourseTerm, useCalendar } from "@/components/calendar-provider";
import { setArchived } from "@/components/use-terms";
import { t, type Locale, type TranslationKey } from "@/lib/i18n";
import { campusTerm, isTerm, withTerm } from "@/lib/terms";

const seasons: Record<string, TranslationKey> = {
  "1": "terms.winter", "3": "terms.spring", "5": "terms.summer", "8": "terms.fall",
};

export function termName(locale: Locale, term: string) {
  return t(locale, seasons[term[3]], { year: 2000 + Number(term.slice(1, 3)) });
}

export function TermBrowser({ children }: { children: ReactNode }) {
  const requested = useSearchParams().get("term");
  const { terms } = useCalendar();
  const term = isTerm(requested) && Object.values(terms.courses).includes(requested) ? requested : null;
  return <CourseTerm term={term} key={term ?? "active"}>{children}</CourseTerm>;
}

export function TermPicker({ available }: { available: string[] }) {
  const { locale, terms, scope: { selected }, now } = useCalendar();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = campusTerm(now);
  const target = selected ?? available.find((term) => term < current && !terms.archived[term]);
  const archived = !!target && terms.archived[target];
  const label = target ? termName(locale, target) : "";

  async function toggle() {
    if (!target || busy) return;
    if (!archived && !window.confirm(t(locale, "terms.confirm", { term: label }))) return;
    setBusy(true);
    const saved = await setArchived(target, !archived);
    setFailed(!saved);
    setBusy(false);
    if (saved && selected) router.replace("/courses", { scroll: false });
  }

  return (
    <div className="mt-4 rounded-xl border border-[var(--line)] p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex flex-wrap items-center gap-2 font-medium">
          {t(locale, "terms.label")}
          <select className="max-w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-2"
            value={selected ?? ""} disabled={busy}
            onChange={(event) => router.push(withTerm("/courses", event.target.value), { scroll: false })}>
            <option value="">{t(locale, "terms.active")}</option>
            {available.map((term) => (
              <option key={term} value={term}>
                {terms.archived[term] ? t(locale, "terms.archived", { term: termName(locale, term) }) : termName(locale, term)}
              </option>
            ))}
          </select>
        </label>
        {target && (archived || target <= current) && (
          <button type="button" onClick={toggle} disabled={busy}
            className="tap-link ml-auto font-semibold text-[var(--link)] hover:underline">
            {t(locale, archived ? "terms.restore" : "terms.archive", { term: label })}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
        {t(locale, selected ? (archived ? "terms.viewing" : "terms.selected") : "terms.hint")}
      </p>
      {failed && <p role="alert" className="mt-2 text-sm text-[var(--warning)]">{t(locale, "terms.failed")}</p>}
    </div>
  );
}
