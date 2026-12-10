"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pin, Search } from "lucide-react";

import { useCalendar } from "@/components/calendar-provider";
import { courseHref } from "@/components/course-landing";
import { ListSkeleton } from "@/components/list-skeleton";
import { browserStorage } from "@/lib/browser-storage";
import { catalogueTitleForCode, loadCourseCatalogue } from "@/lib/course-catalogue";
import {
  ALL_COURSES, MAX_TERM_LENGTH, buildCourseWorkspace, cleanTerm, groupCourses,
  restoreCoursePreferences, saveCoursePreferences,
  type CourseDeadline, type CourseFilters, type CoursePreference, type CourseWorkspaceRow,
} from "@/lib/course-workspace";
import { openGradesStore } from "@/lib/grades-store";
import { formatPoints, type GradesSnapshot } from "@/lib/grades";
import { intlLocale, t, type Locale } from "@/lib/i18n";
import { openMaterialsStore } from "@/lib/materials-store";
import type { MaterialsIndex } from "@/lib/materials";

async function readSavedGrades() {
  return (await openGradesStore()).get();
}

async function readSavedMaterials() {
  const store = await openMaterialsStore();
  try {
    return await store.getIndex();
  } finally {
    store.close?.();
  }
}

function useCourseRecords(readGrades: () => Promise<GradesSnapshot | null>, readMaterials: () => Promise<MaterialsIndex | null>) {
  const [records, setRecords] = useState<{
    grades: GradesSnapshot | null; materials: MaterialsIndex | null; ready: boolean; catalogueReady: boolean; unavailable: boolean;
  }>({ grades: null, materials: null, ready: false, catalogueReady: false, unavailable: false });

  useEffect(() => {
    let version = 0;
    function load() {
      const current = ++version;
      void Promise.allSettled([Promise.resolve().then(readGrades), Promise.resolve().then(readMaterials), loadCourseCatalogue()])
        .then(([grades, materials, catalogue]) => {
          if (current !== version) return;
          setRecords((previous) => ({
            grades: grades.status === "fulfilled" ? grades.value : previous.grades,
            materials: materials.status === "fulfilled" ? materials.value : previous.materials,
            ready: true,
            catalogueReady: catalogue.status === "fulfilled" || previous.catalogueReady,
            unavailable: grades.status === "rejected" || materials.status === "rejected",
          }));
        });
    }
    load();
    window.addEventListener("focus", load);
    window.addEventListener("online", load);
    return () => {
      version++;
      window.removeEventListener("focus", load);
      window.removeEventListener("online", load);
    };
  }, [readGrades, readMaterials]);
  return records;
}

const control = "min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]";
const textLink = "tap-link inline-flex items-center text-sm font-semibold text-[var(--link)] hover:underline";

export function CoursesSection({ readGrades = readSavedGrades, readMaterials = readSavedMaterials }: {
  readGrades?: () => Promise<GradesSnapshot | null>;
  readMaterials?: () => Promise<MaterialsIndex | null>;
}) {
  const { locale, ready, courses, importedTasks, importedCompletedIds, taskCourseFor, now } = useCalendar();
  const records = useCourseRecords(readGrades, readMaterials);
  const [preferences, setPreferences] = useState(() => restoreCoursePreferences(browserStorage()));
  const [preferenceError, setPreferenceError] = useState(false);
  const [filters, setFilters] = useState<CourseFilters>(ALL_COURSES);

  const workspace = useMemo(() => buildCourseWorkspace({
    local: courses, grades: records.grades, materials: records.materials,
    tasks: importedTasks, completedIds: importedCompletedIds, taskCourse: taskCourseFor,
    titleForCode: (code) => records.catalogueReady ? catalogueTitleForCode(code) : null,
    preferences, now,
  }), [courses, records, importedTasks, importedCompletedIds, taskCourseFor, preferences, now]);
  const intl = intlLocale(locale);
  const terms = useMemo(() => groupCourses(workspace.courses, ALL_COURSES, intl), [workspace.courses, intl]);
  const activeTerm = terms.some((term) => term.key === filters.term) ? filters.term : "";
  const groups = useMemo(() => groupCourses(workspace.courses, { ...filters, term: activeTerm }, intl), [workspace.courses, filters, activeTerm, intl]);

  function updateCourse(course: CourseWorkspaceRow, patch: Partial<CoursePreference>) {
    const next = new Map(preferences);
    next.set(course.id, { ...course.preference, ...patch });
    setPreferences(next);
    setPreferenceError(!saveCoursePreferences(browserStorage(), next));
  }

  return (
    <section className="mt-8" aria-labelledby="courses-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 id="courses-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-[var(--ink)]">
          {t(locale, "nav.courses")}
        </h1>
        <Link href="/calendar" className={textLink}>{t(locale, "courses.manage")}</Link>
      </div>
      {records.unavailable ? <p role="status" className="mt-3 text-sm text-[var(--muted)]">{t(locale, "courses.sourcesUnavailable")}</p> : null}
      {preferenceError ? <p role="status" className="mt-3 text-sm text-[var(--muted)]">{t(locale, "common.storageIssue")}</p> : null}

      {!ready || !records.ready ? <ListSkeleton label={t(locale, "common.loading")} /> : workspace.courses.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-5">
          <p className="text-sm text-[var(--muted)]">{t(locale, "courses.empty")}</p>
          <Link href="/helper" className={textLink}>{t(locale, "courses.getData")}</Link>
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 md:grid-cols-[2fr_1fr_1fr]">
            <label className="text-sm font-semibold text-[var(--muted)]">
              {t(locale, "courses.search")}
              <span className="relative mt-1 block">
                <Search aria-hidden size={17} className="pointer-events-none absolute left-3 top-3.5" />
                <input type="search" value={filters.search} className={`${control} pl-9`} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
              </span>
            </label>
            <label className="text-sm font-semibold text-[var(--muted)]">
              {t(locale, "courses.term")}
              <select id="course-term-filter" className={`${control} mt-1`} value={activeTerm}
                onChange={(event) => setFilters({ ...filters, term: event.target.value })}>
                <option value="">{t(locale, "courses.allTerms")}</option>
                {terms.map((group) => <option key={group.key} value={group.key}>{group.term ?? t(locale, "courses.unspecified")}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold text-[var(--muted)]">
              {t(locale, "courses.show")}
              <select id="course-scope" className={`${control} mt-1`} value={filters.scope} onChange={(event) => {
                const scope = event.target.value;
                setFilters({ ...filters, scope: scope === "pinned" || scope === "deadlines" ? scope : "all" });
              }}>
                <option value="all">{t(locale, "courses.all")}</option>
                <option value="pinned">{t(locale, "courses.pinned")}</option>
                <option value="deadlines">{t(locale, "courses.withDeadlines")}</option>
              </select>
            </label>
          </div>

          {groups.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[var(--line)] p-5">
              <p role="status" className="text-sm text-[var(--muted)]">{t(locale, "courses.noMatches")}</p>
              <button type="button" className={textLink} onClick={() => setFilters(ALL_COURSES)}>{t(locale, "courses.resetFilters")}</button>
            </div>
          ) : groups.map((group) => (
            <section key={group.key} className="mt-6" aria-label={group.term ?? t(locale, "courses.unspecified")}>
              <h2 className="font-display text-xl font-semibold text-[var(--ink)]">{group.term ?? t(locale, "courses.unspecified")}</h2>
              <div className="mt-2 grid items-start gap-3 xl:grid-cols-2">
                {group.courses.map((course) => <CourseCard key={course.id} course={course} locale={locale} update={(patch) => updateCourse(course, patch)} />)}
              </div>
            </section>
          ))}
        </>
      )}
      {ready && workspace.unassigned > 0 ? (
        <Link href="/tasks" className={`${textLink} mt-5`}>{t(locale, "courses.unassigned", { count: workspace.unassigned })}</Link>
      ) : null}
    </section>
  );
}

function CourseCard({ course, locale, update }: {
  course: CourseWorkspaceRow; locale: Locale; update: (patch: Partial<CoursePreference>) => void;
}) {
  const { grades, materials, preference } = course;
  function saveTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("term");
    if (input instanceof HTMLInputElement) update({ term: cleanTerm(input.value) });
    event.currentTarget.closest("details")?.removeAttribute("open");
  }
  return (
    <article className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display break-words text-lg font-semibold text-[var(--ink)]">
            {course.label}{course.component ? ` · ${course.component}` : ""}
          </h3>
          {course.title ? <p className="text-sm text-[var(--muted)]">{course.title}</p> : null}
        </div>
        <button type="button" aria-pressed={preference.pinned}
          aria-label={t(locale, preference.pinned ? "courses.unpin" : "courses.pin", { course: course.label })}
          onClick={() => update({ pinned: !preference.pinned })}
          className="tap-icon grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--line)] text-[var(--link)] hover:bg-[var(--c-eef4ff)]">
          <Pin size={17} fill={preference.pinned ? "currentColor" : "none"} aria-hidden />
        </button>
      </div>

      {grades || materials ? (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--muted)]">
          {grades ? (
            <div>
              <Link href={courseHref("/grades", grades.id)} className={textLink}>{t(locale, "nav.grades")}</Link>
              <p>{grades.summary.percent === null
                ? t(locale, "grades.courseSummary", { graded: grades.summary.graded, total: grades.summary.total })
                : t(locale, "courses.pointsSoFar", { percent: formatPoints(grades.summary.percent) })}
                {grades.changes > 0 ? ` · ${t(locale, "courses.gradeChanges", { count: grades.changes })}` : ""}</p>
            </div>
          ) : null}
          {materials ? (
            <div className="flex flex-wrap items-start gap-x-3">
              <Link href={courseHref("/materials", materials.id)} className={textLink}>{t(locale, "courses.materials", { count: materials.count })}</Link>
              {materials.syllabus ? <Link href={courseHref("/materials", materials.id, "syllabus")} className={textLink}>{t(locale, "courses.syllabus")}</Link> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {course.upcoming.length + course.overdue.length + course.completed > 0 ? (
        <div className="mt-4 border-t border-[var(--line)] pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <Link href="/tasks" className={textLink}>{t(locale, "courses.assignments")}</Link>
            <p className="text-xs text-[var(--muted)]">{t(locale, "courses.assignmentCounts", {
              upcoming: course.upcoming.length, overdue: course.overdue.length, completed: course.completed,
            })}</p>
          </div>
          <ul className="mt-1 space-y-1">
            {course.overdue.slice(0, 2).map((deadline) => <DeadlineRow key={deadline.task.id} deadline={deadline} locale={locale} overdue />)}
            {course.upcoming.slice(0, 3).map((deadline) => <DeadlineRow key={deadline.task.id} deadline={deadline} locale={locale} />)}
          </ul>
        </div>
      ) : null}

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer py-1 font-semibold text-[var(--muted)]">{t(locale, "courses.changeTerm")}</summary>
        <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={saveTerm}>
          <label className="min-w-36 flex-1 text-sm text-[var(--muted)]">
            {t(locale, "courses.term")}
            <input key={course.term} name="term" className={`${control} mt-1`} maxLength={MAX_TERM_LENGTH} defaultValue={course.term ?? ""} />
          </label>
          <button type="submit" className="min-h-11 rounded-xl bg-[var(--navy)] px-3 text-sm font-semibold text-white">{t(locale, "courses.saveTerm")}</button>
          {preference.term ? <button type="button" className={textLink} onClick={() => update({ term: null })}>{t(locale, "courses.resetTerm")}</button> : null}
        </form>
      </details>
    </article>
  );
}

function DeadlineRow({ deadline, locale, overdue = false }: { deadline: CourseDeadline; locale: Locale; overdue?: boolean }) {
  const { task, dueAt } = deadline;
  const when = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short", day: "numeric", ...(task.allDay ? {} : { hour: "numeric", minute: "2-digit" }),
  }).format(dueAt);
  return (
    <li className="flex flex-wrap justify-between gap-x-3 text-sm text-[var(--ink)]">
      <span className="min-w-0 break-words">{task.title}</span>
      <time dateTime={task.allDay ? task.dateKey ?? task.start : task.start} className={overdue ? "text-[var(--c-b3412e)]" : "text-[var(--muted)]"}>
        {overdue ? `${t(locale, "courses.overdue")} · ` : ""}{when}
      </time>
    </li>
  );
}
