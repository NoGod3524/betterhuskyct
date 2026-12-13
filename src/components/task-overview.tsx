"use client";

import { formatDate } from "@/lib/format-date";
import { intlLocale, t, type Locale } from "@/lib/i18n";
import type { DueDay } from "@/lib/task-overview";

export function TaskOverview({ days, selected, onChange, locale }: {
  days: DueDay[];
  selected: DueDay | undefined;
  onChange: (key: string | null) => void;
  locale: Locale;
}) {
  const peak = Math.max(1, ...days.map((day) => day.tasks.length));
  const weekday = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short" });
  const label = t(locale, "overview.next7");
  return (
    <div className="mt-4 max-w-xl">
      <div className="flex min-h-7 items-center justify-between gap-2 text-xs">
        <span className="font-semibold">{label}</span>
        {selected && (
          <button type="button" className="tap-link font-medium text-[var(--link)] hover:underline" onClick={() => onChange(null)}>
            {t(locale, "overview.clear")}
          </button>
        )}
      </div>
      <div role="group" aria-label={label} className="mt-1 grid grid-cols-7 gap-1 rounded-xl bg-[var(--subtle)] p-1">
        {days.map(({ key, date, tasks }, index) => {
          const active = key === selected?.key;
          const count = tasks.length;
          const title = t(locale, "overview.day", { day: formatDate(date, locale, { weekday: "long" }), count });
          return (
            <button key={key} type="button" aria-pressed={active} aria-label={title} title={title}
              onClick={() => onChange(active ? null : key)}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-lg py-1.5 text-xs tabular-nums transition focus-visible:outline-2 focus-visible:outline-[var(--blue)] ${
                active ? "bg-[var(--ink)] text-[var(--surface)]" : "hover:bg-[var(--surface)]"
              }`}>
              <span className="font-semibold">{count}</span>
              <span aria-hidden className="flex h-6 items-end">
                <span className={`w-4 rounded-sm ${active ? "bg-current" : count ? "bg-[var(--blue)]" : "bg-[var(--line-strong)]"}`}
                  style={{ height: count ? Math.max(3, Math.round(24 * count / peak)) : 2 }} />
              </span>
              <span className="text-[11px] font-medium">{index === 0 ? t(locale, "group.today") : weekday.format(date)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
