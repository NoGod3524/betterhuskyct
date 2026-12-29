"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CalendarClock, CheckCheck, CircleCheck, FileText, GraduationCap, Megaphone } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { useCalendar } from "@/components/calendar-provider";
import { withTerm } from "@/lib/terms";
import { ListSkeleton } from "@/components/list-skeleton";
import { markChangesAsRead, useChanges } from "@/components/use-changes";
import { CHANGES_RETENTION_DAYS, MAX_CHANGES, type ChangeEntry } from "@/lib/changes";
import { courseKey, coursePath, tabForPage } from "@/lib/course-key";
import { intlLocale, t, type Locale, type TranslationKey } from "@/lib/i18n";

const CHANGE_ICONS = {
  grade: GraduationCap,
  "announcement-new": Megaphone,
  "announcement-edited": Megaphone,
  "deadline-moved": CalendarClock,
  "deadline-added": CalendarClock,
  "file-new": FileText,
  "done-by-huskyct": CircleCheck,
};

const KIND_LABELS: Record<ChangeEntry["kind"], TranslationKey> = {
  grade: "changes.kind.grade",
  "announcement-new": "changes.kind.announcement-new",
  "announcement-edited": "changes.kind.announcement-edited",
  "deadline-moved": "changes.kind.deadline-moved",
  "deadline-added": "changes.kind.deadline-added",
  "file-new": "changes.kind.file-new",
  "done-by-huskyct": "changes.kind.done-by-huskyct",
};

const PAGE_LABELS: Record<NonNullable<ChangeEntry["ref"]>["page"], TranslationKey> = {
  "/grades": "nav.grades",
  "/announcements": "nav.announcements",
  "/tasks": "nav.tasks",
  "/materials": "nav.materials",
  "/calendar": "nav.calendar",
};

function detailValue(value: string, kind: ChangeEntry["kind"], locale: Locale): string {
  if ((kind === "deadline-moved" || kind === "deadline-added") && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" }).format(new Date(year, month - 1, day));
  }
  if ((kind === "deadline-moved" || kind === "deadline-added") && Number.isFinite(Date.parse(value))) {
    return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  }
  return value;
}

/**
 * Where a change's link goes: a page of the course it is about when it has one, so a new grade
 * opens that course's grades; otherwise the all-courses page it was recorded for.
 */
export function changeHref(entry: ChangeEntry): string | null {
  if (!entry.ref) return null;
  const key = courseKey(entry.courseCode);
  return key ? coursePath(key, tabForPage(entry.ref.page)) : entry.ref.page;
}

export function ChangesSection({ preview = false, course = null }: { preview?: boolean; /** On a course's page: only that course's changes, under no heading. */ course?: string | null }) {
  const { locale, courseColorFor, scope } = useCalendar();
  const { store: allChanges, ready, unavailable } = useChanges();
  const store = useMemo(
    () => (course ? { ...allChanges, entries: allChanges.entries.filter((entry) => courseKey(entry.courseCode) === course) } : allChanges),
    [allChanges, course],
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const unread = store.entries.filter((entry) => !entry.read).length;
  const DayHeading = preview ? "h3" : "h2";
  const ItemHeading = preview ? "h4" : "h3";
  const groups = useMemo(() => {
    const days = new Map<string, ChangeEntry[]>();
    const sorted = [...store.entries].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const entries = preview ? sorted.filter((entry) => !entry.read).slice(0, 5) : sorted;
    for (const entry of entries) {
      const day = new Date(entry.at).toDateString();
      const entries = days.get(day) ?? [];
      entries.push(entry);
      days.set(day, entries);
    }
    return [...days.values()];
  }, [store, preview]);
  const dayFormat = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "full" });
  const timeFormat = new Intl.DateTimeFormat(intlLocale(locale), { timeStyle: "short" });

  async function markRead(ids?: readonly string[]) {
    // On a course's page "all" means all of this course's, not every course's.
    const which = ids ?? store.entries.filter((entry) => !entry.read).map((entry) => entry.id);
    setSaveFailed(!(await markChangesAsRead({ ids: which })));
  }

  const markAll = ready && unread > 0 ? (
    <button type="button" onClick={() => markRead()} className={preview ? "tap-link bh-link" : "btn btn-quiet"}>
      <CheckCheck size={16} aria-hidden />{t(locale, "changes.markAllRead")}
    </button>
  ) : null;

  return (
    <section className={preview ? "bh-panel bh-changes" : course ? "mt-4" : "bh-page"} aria-labelledby={course ? undefined : "changes-heading"}>
      {course ? (
        markAll && <div className="flex justify-end">{markAll}</div>
      ) : preview ? (
        <div className="bh-panel-head">
          <h2 id="changes-heading">
            <Bell size={19} aria-hidden />
            {t(locale, "changes.previewTitle")}
            {ready && unread > 0 ? <span className="bh-count">{unread}</span> : null}
          </h2>
          {markAll}
        </div>
      ) : (
        <PageHeader
          icon={Bell}
          id="changes-heading"
          title={t(locale, "changes.title")}
          description={<>
            <p>{t(locale, "changes.description")}</p>
            <p className="mt-1 text-xs">{t(locale, "changes.retention", { count: MAX_CHANGES, days: CHANGES_RETENTION_DAYS })}</p>
          </>}
        >
          {markAll}
        </PageHeader>
      )}

      {unavailable || saveFailed ? <p role="alert" className="mt-4 text-sm text-[var(--danger)]">{t(locale, unavailable ? "changes.unavailable" : "errors.saveFailed")}</p> : null}

      {!ready ? <ListSkeleton label={t(locale, "common.loading")} /> : preview && unread === 0 && !unavailable ? (
        <p className="bh-empty">{t(locale, store.entries.length > 0 ? "changes.allRead" : "changes.previewEmpty")}</p>
      ) : course && store.entries.length === 0 && !unavailable ? (
        <p className="mt-2 text-sm text-[var(--muted)]">{t(locale, "changes.courseEmpty")}</p>
      ) : store.entries.length === 0 && !unavailable ? (
        <div className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] p-6">
          <p className="text-sm font-semibold">{t(locale, "changes.emptyTitle")}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{t(locale, "changes.emptyBody")}</p>
        </div>
      ) : (
        <div className={preview ? "bh-feed" : "bh-panel bh-feed bh-changes mt-4"}>
          {groups.map((entries) => (
            <section key={new Date(entries[0].at).toDateString()}>
              <DayHeading>{dayFormat.format(new Date(entries[0].at))}</DayHeading>
              <ul>
                {entries.map((entry) => {
                  const color = entry.courseCode ? courseColorFor(entry.courseCode) : null;
                  const Icon = CHANGE_ICONS[entry.kind];
                  return (
                    <li key={entry.id} className="bh-entry" data-read={entry.read}>
                      <span className="bh-entry-icon" data-kind={entry.kind} role={entry.read ? undefined : "img"} aria-label={entry.read ? undefined : t(locale, "changes.unread")}>
                        <Icon size={17} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="bh-entry-meta">
                          {entry.courseCode && !course ? (
                            <span className="inline-flex items-center gap-1.5 rounded bg-[var(--subtle)] px-1.5 py-0.5 font-semibold text-[var(--ink)]">
                              {color ? <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden /> : null}
                              {entry.courseCode}
                            </span>
                          ) : null}
                          <span className="bh-entry-kind">{t(locale, KIND_LABELS[entry.kind])}</span>
                          <time dateTime={entry.at} className="ml-auto tabular-nums">{timeFormat.format(new Date(entry.at))}</time>
                        </div>
                        <ItemHeading className="mt-1.5 break-words text-[15px] font-semibold leading-6">{entry.title}</ItemHeading>
                        {entry.detail && (entry.detail.from || entry.detail.to) ? (
                          <p className="mt-1 break-words text-sm text-[var(--muted)]">
                            {entry.detail.from ? <span>{detailValue(entry.detail.from, entry.kind, locale)}</span> : null}
                            {entry.detail.to ? (
                              <span>{entry.detail.from ? " → " : null}{detailValue(entry.detail.to, entry.kind, locale)}</span>
                            ) : null}
                          </p>
                        ) : null}
                        {entry.detail?.text ? <p className="mt-1 whitespace-pre-line break-words text-sm text-[var(--muted)]">{entry.detail.text}</p> : null}
                        <div className="bh-entry-actions">
                          {entry.ref ? <Link href={withTerm(changeHref(entry)!, scope.selected)} className="tap-link hover:underline">{t(locale, "changes.openPage", { page: t(locale, PAGE_LABELS[entry.ref.page]) })}</Link> : null}
                          {!entry.read ? <button type="button" onClick={() => markRead([entry.id])} aria-label={t(locale, "changes.markReadLabel", { title: entry.title })} className="tap-link hover:underline">{t(locale, "changes.markRead")}</button> : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {preview && (
        <Link href="/changes" className="tap-link bh-link bh-history">
          {t(locale, "changes.viewAll")}<ArrowRight size={16} aria-hidden />
        </Link>
      )}
    </section>
  );
}
