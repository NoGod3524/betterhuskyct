"use client";

import { Megaphone } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { PageHeader } from "@/components/page-header";
import { useAiPlan } from "@/components/ai-plan-provider";
import { ruleActions } from "@/lib/announcement-plan";
import { CandidateList } from "@/components/announcement-actions-panel";
import { openSyncCenter } from "@/components/sync-center";
import { ChangePanel } from "@/components/announcement-changes-panel";
import { AnnouncementSummary, type SummaryCourse } from "@/components/announcement-summary";
import { useCalendar } from "@/components/calendar-provider";
import { DemoNote } from "@/components/demo-note";
import { useDecisions, useVersionStore } from "@/components/use-announcement-state";
import { useChanges } from "@/components/use-changes";
import { useSeenAnnouncementsRaw, useViewedAnnouncements } from "@/components/use-seen";
import { chipStyle } from "@/lib/course-colors";
import { dateFormatter, formatDate } from "@/lib/format-date";
import { extractCandidates, type ActionKind } from "@/lib/announcement-actions";
import { applyFilters, huskyctCourseIds, isFiltering, NO_FILTERS, originalUrl, type Filters, type Recency } from "@/lib/announcement-filters";
import { mentionsAttachment, segmentsOf } from "@/lib/announcement-text";
import { latestChange } from "@/lib/announcement-versions";
import { GRADES_STORAGE_KEY } from "@/lib/grades-store";
import { MAX_ANNOUNCEMENT_BODY, postedTime, type Announcement } from "@/lib/announcements";
import { normaliseCourseCode } from "@/lib/courses";
import { createDemoAnnouncements } from "@/lib/demo-content";
import { t, type Locale, type TranslationKey } from "@/lib/i18n";
import { unseenAnnouncements } from "@/lib/seen";

/**
 * A body is shown two lines deep, with a button for the rest once it is longer
 * than this; and the list shows this many before it asks first.
 *
 * A term of announcements with full bodies is a long page, and the useful part
 * of most of them is the first line. Cutting each one short keeps a scan
 * possible; the reader who wants the rest asks for it.
 */
const CLAMP_LENGTH = 160;
const COLLAPSED_COUNT = 12;

/** The filter key for announcements filed under no course. */
const NO_COURSE = "__none";

/**
 * The one key both the filter chips and the filter itself use: the course code.
 *
 * They used to compute it separately — the chips from `courseId ?? "__none"`,
 * the filter from `courseId` alone — so "No course" matched nothing and showed
 * an empty list.
 *
 * And it used to be the local course id, which an announcement only has when
 * the course list on the import page holds exactly one course with its code.
 * Someone who never filled that list in — or has a lecture and a discussion
 * under one code — saw every announcement under "No course", each one still
 * labelled with the course it came from. The code is what every announcement
 * from the helper carries, so it is what groups them; "No course" is left for
 * the ones that really have none.
 */
function courseKeyOf(entry: Announcement, codeForId: (courseId: string) => string | null): string {
  const code = entry.courseCode ?? (entry.courseId ? codeForId(entry.courseId) : null);
  const normalised = code ? normaliseCourseCode(code).toUpperCase() : "";
  return normalised || NO_COURSE;
}

/**
 * What the courses have said, grouped by course and newest first.
 *
 * Read-only on purpose. An announcement is prose — "the midterm moves to the
 * 14th" — and pulling dates out of prose would mean guessing, which is how a
 * wrong deadline ends up in a list the user trusts. The deadlines that arrive
 * alongside these keep coming from the to-do list, where they were structured
 * to begin with.
 */
/** The page's "10/5/26, 4:00 PM" as 2026/10/05 4:00 PM; words that are not a moment are shown as they came. */
function postedLabel(posted: string, locale: Locale): string {
  const at = postedTime(posted);
  return at === null ? posted : formatDate(new Date(at), locale, { time: true });
}

export function AnnouncementsSection({
  summariesEnabled = false,
  course = null,
}: {
  /** Whether this server can summarise: it has a model key. Off, the panel is not shown at all. */
  summariesEnabled?: boolean;
  /** On a course's page: only that course, with no heading or course list of its own. */
  course?: string | null;
}) {
  const { locale, announcements: saved, courses, clearAnnouncements, courseColorFor, calendarReady, isImported, now: clock, scope } = useCalendar();
  // Before the first sync, examples show what this page is for; nothing about them is stored.
  const demo = calendarReady && !isImported && saved.length === 0;
  const announcements = useMemo(() => (demo ? createDemoAnnouncements(clock) : saved), [demo, saved, clock]);
  const [pickedCourse, setCourseFilter] = useState<string | null>(null);
  const courseFilter = course ?? pickedCourse;
  const [expanded, setExpanded] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  // The to-do page links here with the changed ones already picked.
  const [filters, setFilters] = useState<Filters>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("filter") === "changed" ? { ...NO_FILTERS, onlyChanged: true } : NO_FILTERS,
  );
  const versions = useVersionStore();
  const decisions = useDecisions();
  const planActions = useAiPlan()?.announcementActions;

  const { store: changes, ready: changesReady } = useChanges();
  const reads = useSeenAnnouncementsRaw();
  const unseen = useMemo(() => demo ? new Set<string>() : unseenAnnouncements(announcements, reads, changes.entries),
    [demo, announcements, reads, changes.entries]);

  function toggleOpen(id: string) {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const courseNameFor = useMemo(() => {
    const byId = new Map(courses.map((course) => [course.id, course.code]));
    return (courseId: string) => byId.get(courseId) ?? null;
  }, [courses]);

  const byCourse = useMemo(
    () =>
      courseFilter
        ? announcements.filter((entry) => courseKeyOf(entry, courseNameFor) === courseFilter)
        : announcements,
    [announcements, courseFilter, courseNameFor],
  );

  // What the rules found and what changed, per announcement, for the filters and the chips.
  const actionsById = useMemo(() => new Map(announcements.map((entry) =>
    [entry.id, planActions?.get(entry.id) ?? ruleActions(extractCandidates(entry), decisions)])),
    [announcements, planActions, decisions]);
  const changeById = useMemo(
    () => new Map(announcements.map((entry) => [entry.id, latestChange(entry.id, versions[entry.id], entry.posted)])),
    [announcements, versions],
  );
  const hasActions = (id: string) => (actionsById.get(id)?.pending ?? 0) > 0;
  const isChanged = (id: string) => changeById.get(id) !== null && changeById.get(id) !== undefined;
  const now = clock.getTime();
  const filterContext = { now, unseen, hasActions, isChanged };
  const visible = useMemo(
    () => applyFilters(byCourse, filters, filterContext),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byCourse, filters, unseen, actionsById, changeById, now],
  );
  const counts = {
    onlyNew: applyFilters(byCourse, { ...NO_FILTERS, onlyNew: true }, filterContext).length,
    onlyActions: applyFilters(byCourse, { ...NO_FILTERS, onlyActions: true }, filterContext).length,
    onlyChanged: applyFilters(byCourse, { ...NO_FILTERS, onlyChanged: true }, filterContext).length,
  };
  const courseIds = huskyctCourseIds(readGradesRaw(), scope.includes);

  /**
   * Which courses actually have something, so the filter never offers a course
   * that leads to an empty page.
   */
  const filterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of announcements) {
      const key = courseKeyOf(entry, courseNameFor);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [announcements, courseNameFor]);

  const shown = expanded ? visible : visible.slice(0, COLLAPSED_COUNT);
  useViewedAnnouncements(demo || !changesReady ? null : announcements, shown, changes.entries);

  const dateFormat = useMemo(
    () =>
      dateFormatter(locale, { time: true }),
    [locale],
  );

  /** The course a summary is for: only once one is picked, since a summary is per course. */
  function summaryCourseFor(key: string | null): SummaryCourse | null {
    if (key === null) return null;
    if (key === NO_COURSE) {
      return {
        label: t(locale, "announcements.uncoursed"),
        modelLabel: "announcements not filed under a course",
      };
    }
    return { label: key, modelLabel: key };
  }

  function labelFor(entry: Announcement): string {
    const key = courseKeyOf(entry, courseNameFor);
    return key === NO_COURSE ? t(locale, "announcements.uncoursed") : key;
  }

  return (
    <section className={course ? "mt-4" : "bh-page"} aria-labelledby={course ? undefined : "announcements-heading"}>
      {!course && (
        <PageHeader
          icon={Megaphone}
          id="announcements-heading"
          title={t(locale, "announcements.title")}
          description={t(locale, "announcements.description")}
        >
          {announcements.length > 0 && !demo ? (
            <button
              type="button"
              onClick={clearAnnouncements}
              className="btn btn-quiet"
            >
              {t(locale, "announcements.clear")}
            </button>
          ) : null}
        </PageHeader>
      )}

      {demo ? <DemoNote /> : null}

      {byCourse.length === 0 ? (
        <div className="bh-placeholder mt-4">
          <p className="text-sm font-semibold">
            {t(locale, "announcements.emptyTitle")}
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t(locale, "announcements.emptyBody")}
          </p>
          <button type="button" onClick={openSyncCenter} className="tap-link mt-3 inline-flex text-sm font-semibold text-[var(--link)] hover:underline">
            {t(locale, "announcements.emptyCta")}
          </button>
        </div>
      ) : (
        <div className={course ? "" : "bh-bulletins"}>
          {/* The courses: a row of chips on a phone, a list beside the announcements on a wide screen. */}
          {course ? null : <div
            role="group"
            aria-label={t(locale, "announcements.allCourses")}
            className="bh-subjects"
          >
            <CourseButton active={courseFilter === null} onClick={() => setCourseFilter(null)} count={announcements.length}>
              {t(locale, "announcements.allCourses")}
            </CourseButton>
            {filterOptions.map(([key, count]) => (
              <CourseButton
                key={key}
                active={courseFilter === key}
                onClick={() => setCourseFilter(key)}
                count={count}
                color={key === NO_COURSE ? null : courseColorFor(key)}
              >
                {key === NO_COURSE ? t(locale, "announcements.uncoursed") : key}
              </CourseButton>
            ))}
          </div>}

          <div className="min-w-0">
            {summariesEnabled && !demo ? (
              <AnnouncementSummary
                key={courseFilter ?? "__all"}
                locale={locale}
                course={summaryCourseFor(courseFilter)}
                announcements={byCourse}
              />
            ) : null}

            <div role="group" aria-label={t(locale, "ann.filter.label")} className="mt-4 flex flex-wrap items-center gap-2 text-xs first:mt-0">
              <label className="flex items-center gap-1.5">
                <span className="text-[var(--muted)]">{t(locale, "ann.filter.recency")}</span>
                <select
                  value={filters.recency}
                  onChange={(event) => setFilters({ ...filters, recency: event.target.value as Recency })}
                  className="h-8 rounded-md border border-[var(--line)] bg-[var(--surface)] px-1.5"
                >
                  <option value="all">{t(locale, "ann.filter.all")}</option>
                  <option value="7">{t(locale, "ann.filter.7")}</option>
                  <option value="30">{t(locale, "ann.filter.30")}</option>
                </select>
              </label>
              {(
                [
                  ["onlyNew", "ann.filter.new"],
                  ["onlyActions", "ann.filter.actions"],
                  ["onlyChanged", "ann.filter.changed"],
                ] as const
              ).map(([name, label]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filters[name]}
                  onClick={() => setFilters({ ...filters, [name]: !filters[name] })}
                  className="bh-filter"
                >
                  {t(locale, label)} ({counts[name]})
                </button>
              ))}
              {isFiltering(filters) ? (
                <button type="button" onClick={() => setFilters(NO_FILTERS)} className="font-medium text-[var(--link)] hover:underline">
                  {t(locale, "ann.filter.clear")}
                </button>
              ) : null}
            </div>

            <p className="mt-3 text-xs text-[var(--muted)]">
              {t(locale, "announcements.count", { count: visible.length })}
            </p>
            {visible.length === 0 ? (
              <p className="card mt-2 p-4 text-sm text-[var(--muted)]" role="status">
                {t(locale, "ann.filter.none")}
              </p>
            ) : null}
            <ul className="bh-panel bh-announcements mt-2 divide-y divide-[var(--line)]">
              {shown.map((entry) => {
                const open = openIds.has(entry.id);
                const key = courseKeyOf(entry, courseNameFor);
                const color = key === NO_COURSE ? null : courseColorFor(key);
                return (
                  <li key={entry.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                      <span
                        className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]"
                        style={color ? chipStyle(color) : undefined}
                      >
                        {labelFor(entry)}
                      </span>
                      {unseen.has(entry.id) ? <span className="shrink-0 rounded bg-[var(--warning-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--warning)]">{t(locale, "seen.new")}</span> : null}
                      {isChanged(entry.id) ? (
                        <span className="shrink-0 rounded bg-[var(--warning-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
                          {t(locale, "ann.chip.changed")}
                        </span>
                      ) : null}
                      {[...new Set((actionsById.get(entry.id)?.open ?? []).map((candidate) => candidate.kind))]
                        .filter((kind): kind is Exclude<ActionKind, "mention"> => kind !== "mention")
                        .map((kind) => (
                          <span key={kind} className="shrink-0 rounded bg-[var(--subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                            {t(locale, `annKind.${kind}` as TranslationKey)}
                          </span>
                        ))}
                      <span className="ml-auto tabular-nums">
                        {entry.posted
                          ? t(locale, "announcements.posted", { value: postedLabel(entry.posted, locale) })
                          : t(locale, "announcements.collected", {
                              value: dateFormat.format(new Date(entry.announced)),
                            })}
                      </span>
                    </div>

                    <h2 className="bh-tile-title mt-2">{entry.title}</h2>

                    {entry.body ? <AnnouncementBody body={entry.body} open={open} /> : null}
                    {entry.body && entry.body.length > CLAMP_LENGTH ? (
                      <button
                        type="button"
                        onClick={() => toggleOpen(entry.id)}
                        aria-expanded={open}
                        className="tap-link mt-1 text-xs font-medium text-[var(--link)] hover:underline"
                      >
                        {t(locale, open ? "announcements.collapse" : "announcements.expand")}
                      </button>
                    ) : null}

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                      {demo ? null : (
                        <a href={originalUrl(entry.courseCode, courseIds, entry.sourceCourseId)} target="_blank" rel="noopener noreferrer" className="tap-link font-semibold text-[var(--link)] hover:underline">
                          {t(locale, "ann.openOriginal")}
                        </a>
                      )}
                      {mentionsAttachment(entry.body) ? <span>{t(locale, "ann.attachment")}</span> : null}
                      {entry.body.length >= MAX_ANNOUNCEMENT_BODY - 5 ? <span>{t(locale, "ann.truncated", { count: MAX_ANNOUNCEMENT_BODY })}</span> : null}
                    </div>

                    <ChangePanel announcement={entry} locale={locale} />
                    <CandidateList announcement={entry} actions={actionsById.get(entry.id)} locale={locale} versionAt={versions[entry.id]?.slice(-1)[0]?.at ?? null} />
                  </li>
                );
              })}
            </ul>

            {visible.length > COLLAPSED_COUNT ? (
              <button type="button" onClick={() => setExpanded((value) => !value)} className="btn btn-quiet mt-4">
                {expanded
                  ? t(locale, "announcements.showLess")
                  : t(locale, "announcements.showMore")}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}

/** The announcement exactly as saved, with the key sentences marked and the links live. */
function AnnouncementBody({ body, open }: { body: string; open: boolean }) {
  const segments = useMemo(() => segmentsOf(body), [body]);
  return (
    <p className={`mt-1 whitespace-pre-line text-sm leading-6 text-[var(--muted)] ${open ? "" : "line-clamp-2"}`}>
      {segments.map((segment, index) =>
        segment.url ? (
          <a key={index} href={segment.url} target="_blank" rel="noopener noreferrer" className="break-all font-medium text-[var(--link)] underline">
            {segment.text}
          </a>
        ) : segment.key ? (
          <mark key={index} className="rounded bg-[var(--warning-soft)] px-0.5 text-[var(--ink)]">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </p>
  );
}

/** What the grades say about HuskyCT's course ids, for the link to the original; nothing on the server. */
function readGradesRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(GRADES_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** One course in the list beside the announcements: its colour, its name and how many it has. */
function CourseButton({
  active,
  onClick,
  count,
  color = null,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  color?: string | null;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="bh-filter"
    >
      {color ? <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden /> : null}
      <span>{children}</span>
      <span className="ml-auto pl-1 text-xs tabular-nums text-[var(--muted)]">{count}</span>
    </button>
  );
}
