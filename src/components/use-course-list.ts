"use client";

import { useEffect, useMemo, useState } from "react";

import { useCalendar } from "@/components/calendar-provider";
import { DELIVERY_EVENT, type DeliveryDetail } from "@/components/helper-deliveries";
import { useSyncStatus } from "@/components/sync-status-view";
import { useChanges } from "@/components/use-changes";
import { isDeadline, type CalendarTask } from "@/lib/calendar-types";
import { courseKey } from "@/lib/course-key";
import { courseOutlineLookup } from "@/lib/course-outline";
import { isCustomEventId } from "@/lib/custom-events";
import { dueTimestamp, startOfLocalDay } from "@/lib/date-utils";
import { parseStoredGrades, summarizeCourse, type GradesSnapshot } from "@/lib/grades";
import { GRADES_CHANGED, GRADES_STORAGE_KEY } from "@/lib/grades-store";
import type { MaterialsIndex } from "@/lib/materials";
import { openMaterialsStore } from "@/lib/materials-store";
import { scopedGrades, scopedMaterials } from "@/lib/terms";

/** One course as the course list shows it, gathered from every source that names it. */
export type CourseSummary = {
  key: string;
  color: string | null;
  /** Open deadlines from today on. */
  open: number;
  next: CalendarTask | null;
  unread: number;
  announcements: number;
  files: number;
  /** The points so far as a percentage, when the gradebook has any. */
  percent: number | null;
};

function readGrades(): GradesSnapshot | null {
  try {
    return parseStoredGrades(JSON.parse(window.localStorage.getItem(GRADES_STORAGE_KEY) || "null"));
  } catch {
    return null;
  }
}

/** The course files' index, read again whenever the helper delivers. Null until read, or if storage is blocked. */
function useMaterialsIndex() {
  const [index, setIndex] = useState<MaterialsIndex | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    let revision = 0;
    const store = openMaterialsStore();
    const load = () => {
      const request = ++revision;
      void store
        .then((store) => store.getIndex())
        .then((next) => {
          if (request === revision) setIndex(next);
        })
        .catch(() => undefined)
        .finally(() => {
          if (request === revision) {
            setLoaded(true);
            setRefreshing(false);
          }
        });
    };
    const refresh = (event: Event) => {
      const detail = (event as CustomEvent<DeliveryDetail>).detail;
      // The directory changes at the start and end of a delivery, not for every file.
      if (detail?.kind !== "materials") return;
      const { phase, stored, failed } = detail.state;
      if (phase !== "done" && !(phase === "receiving" && stored + failed === 0)) return;
      setRefreshing(true);
      load();
    };
    load();
    window.addEventListener(DELIVERY_EVENT, refresh);
    return () => {
      revision++;
      window.removeEventListener(DELIVERY_EVENT, refresh);
    };
  }, []);
  return { index, loaded, refreshing };
}

function useGrades(): { grades: GradesSnapshot | null; loaded: boolean } {
  const [grades, setGrades] = useState<GradesSnapshot | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const load = () => {
      setGrades(readGrades());
      setLoaded(true);
    };
    load();
    window.addEventListener(GRADES_CHANGED, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(GRADES_CHANGED, load);
      window.removeEventListener("storage", load);
    };
  }, []);
  return { grades, loaded };
}

const directOnly = courseOutlineLookup({});

/** Read each source once per list. Never guess a section while the other sources are loading. */
export function useCourseSources() {
  const { calendarReady, isImported, tasks, courseLabelFor, subscriptions, announcements, scope } = useCalendar();
  const status = useSyncStatus();
  const { index, loaded: materialsLoaded, refreshing } = useMaterialsIndex();
  const { grades: savedGrades, loaded: gradesLoaded } = useGrades();
  const materials = useMemo(() => scopedMaterials(index, scope), [index, scope]);
  const grades = useMemo(() => scopedGrades(savedGrades, scope), [savedGrades, scope]);
  const ready = calendarReady && materialsLoaded && gradesLoaded;
  // A real gradebook or directory can arrive before the first calendar.
  const demoCodes = useMemo(() => isImported ? [] : tasks
    .filter((task) => !isCustomEventId(task.id))
    .map((task) => courseLabelFor(task)?.code), [isImported, tasks, courseLabelFor]);
  const lookup = useMemo(() => courseOutlineLookup({
    subscriptions: subscriptions.map((feed) => ({ events: feed.events.filter((event) => scope.includes(event.sourceCourseId)) })),
    announcements,
    courses: [...(grades?.courses ?? []), ...(materials?.courses ?? []), ...(status?.courses ?? []).filter((course) => scope.includes(course.id))],
    demoCodes,
  }), [subscriptions, announcements, grades, materials, status, demoCodes, scope]);
  return { ready, materials, grades, index, savedGrades, outlineFor: ready && !refreshing ? lookup : directOnly };
}

/**
 * Every course the student has, by code, with what is waiting in each. A course is any code that
 * shows up in the deadlines, announcements, files, grades or changes, so nothing has to be set up.
 */
export function useCourseList() {
  const { tasks, hiddenTasks, doneIds, now, courseLabelFor, courseColorFor, announcements, courses: courseBook, terms, calendarTerms } = useCalendar();
  const changes = useChanges();
  const { ready, materials, grades, index, savedGrades, outlineFor } = useCourseSources();
  // The helper knows about past memberships with no saved rows. Offer only terms with data here.
  const available = useMemo(() => {
    const known = new Set(calendarTerms);
    for (const row of [...(index?.courses ?? []), ...(savedGrades?.courses ?? [])]) {
      if (terms.courses[row.id]) known.add(terms.courses[row.id]);
    }
    for (const term of Object.values(terms.courses)) if (terms.archived[term]) known.add(term);
    return [...known].sort().reverse();
  }, [index, savedGrades, terms, calendarTerms]);

  const courses = useMemo(() => {
    const byKey = new Map<string, CourseSummary>();
    const entry = (code: string | null | undefined) => {
      const key = courseKey(code);
      if (!key) return null;
      let found = byKey.get(key);
      if (!found) {
        found = { key, color: courseColorFor(key), open: 0, next: null, unread: 0, announcements: 0, files: 0, percent: null };
        byKey.set(key, found);
      }
      return found;
    };

    const today = startOfLocalDay(now).valueOf();
    for (const task of tasks) {
      if (!isDeadline(task)) continue;
      const course = entry(courseLabelFor(task)?.code);
      if (!course || doneIds.has(task.id)) continue;
      const due = dueTimestamp(task);
      if (due === null || due < today) continue;
      course.open += 1;
      const nextDue = course.next ? dueTimestamp(course.next) : null;
      if (nextDue === null || due < nextDue) course.next = task;
    }
    // Keep the course reachable when its last task is hidden, without counting that task.
    for (const task of hiddenTasks) entry(courseLabelFor(task)?.code);
    const codeForId = new Map(courseBook.map((course) => [course.id, course.code]));
    for (const announcement of announcements) {
      const course = entry(announcement.courseCode ?? (announcement.courseId ? codeForId.get(announcement.courseId) : null));
      if (course) course.announcements += 1;
    }
    for (const change of changes.store.entries) {
      const course = entry(change.courseCode);
      if (course && !change.read) course.unread += 1;
    }
    for (const course of materials?.courses ?? []) {
      const found = entry(course.code);
      if (found) found.files += course.files.length;
    }
    for (const course of grades?.courses ?? []) {
      const found = entry(course.code);
      if (found) found.percent = summarizeCourse(course).percent;
    }
    return [...byKey.values()].sort((left, right) => left.key.localeCompare(right.key));
  }, [tasks, hiddenTasks, doneIds, now, courseLabelFor, courseColorFor, announcements, courseBook, changes.store, materials, grades]);

  return { ready: ready && changes.ready, courses, outlineFor, available };
}
