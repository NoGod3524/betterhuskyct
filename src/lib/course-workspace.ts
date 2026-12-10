import { isDeadline, type CalendarTask } from "./calendar-types.ts";
import type { Course, CourseComponent, TaskCourse } from "./courses.ts";
import { dueTimestamp } from "./date-utils.ts";
import { summarizeCourse, type GradeSummary, type GradesCourse, type GradesSnapshot } from "./grades.ts";
import { isHuskyctId } from "./huskyct.ts";
import { isSyllabus, materialsCourseKey, type MaterialsCourse, type MaterialsIndex } from "./materials.ts";
import { isRecord } from "./payload.ts";

export const COURSE_WORKSPACE_KEY = "huskypilot.courseWorkspace.v1";
export const MAX_TERM_LENGTH = 60;

export type CoursePreference = { pinned: boolean; term: string | null };
export type CoursePreferences = ReadonlyMap<string, CoursePreference>;
const DEFAULT_PREFERENCE: CoursePreference = { pinned: false, term: null };

export function cleanTerm(value: unknown): string | null {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, MAX_TERM_LENGTH) || null : null;
}

export function restoreCoursePreferences(storage: Pick<Storage, "getItem"> | null): CoursePreferences {
  const preferences = new Map<string, CoursePreference>();
  try {
    const saved: unknown = JSON.parse(storage?.getItem(COURSE_WORKSPACE_KEY) ?? "null");
    if (!isRecord(saved) || saved.version !== 1 || !isRecord(saved.courses)) return preferences;
    for (const [id, value] of Object.entries(saved.courses)) {
      if (id && isRecord(value)) preferences.set(id, { pinned: value.pinned === true, term: cleanTerm(value.term) });
    }
  } catch {
    // The course list can still be viewed when its preferences cannot be read.
  }
  return preferences;
}

export function saveCoursePreferences(storage: Pick<Storage, "setItem"> | null, preferences: CoursePreferences): boolean {
  if (!storage) return false;
  try {
    storage.setItem(COURSE_WORKSPACE_KEY, JSON.stringify({ version: 1, courses: Object.fromEntries(preferences) }));
    return true;
  } catch {
    return false;
  }
}

export type CourseDeadline = { task: CalendarTask; dueAt: number };
export type CourseWorkspaceRow = {
  id: string;
  label: string;
  title: string | null;
  component: CourseComponent | null;
  term: string | null;
  preference: CoursePreference;
  grades: { id: string; summary: GradeSummary; changes: number } | null;
  materials: { id: string; count: number; syllabus: boolean } | null;
  completed: number;
  overdue: CourseDeadline[];
  upcoming: CourseDeadline[];
};

type CourseSources = {
  id: string;
  aliases: string[];
  code: string | null;
  fallback: string;
  component: CourseComponent | null;
  term: string | null;
  grades: GradesCourse | null;
  materials: MaterialsCourse | null;
  completed: number;
  overdue: CourseDeadline[];
  upcoming: CourseDeadline[];
};

function codeKey(code: string | null): string {
  const name = code?.trim().replace(/\s+/g, " ").toUpperCase() ?? "";
  return name.replace(/^([A-Z]{2,8})[ -]*(\d{3,4}[A-Z]?)$/, "$1 $2");
}

function sameTerm(a: string | null, b: string | null): boolean {
  return !a || !b || a.toLowerCase() === b.toLowerCase();
}

function orderDeadline(a: CourseDeadline, b: CourseDeadline): number {
  return a.dueAt - b.dueAt || a.task.id.localeCompare(b.task.id);
}

const huskyctKey = (id: string) => `huskyct:${id}`;

export function buildCourseWorkspace(input: {
  local: Course[];
  grades: GradesSnapshot | null;
  materials: MaterialsIndex | null;
  tasks: CalendarTask[];
  completedIds: ReadonlySet<string>;
  taskCourse: (task: CalendarTask) => TaskCourse;
  titleForCode: (code: string) => string | null;
  preferences: CoursePreferences;
  now: Date;
}): { courses: CourseWorkspaceRow[]; unassigned: number } {
  const sources = new Map<string, CourseSources>();
  const byCode = new Map<string, CourseSources[]>();
  const local = new Map<string, CourseSources>();

  function addCode(row: CourseSources, code: string | null) {
    const key = codeKey(code);
    if (!key) return;
    const existing = byCode.get(key);
    if (existing) {
      if (!existing.includes(row)) existing.push(row);
    } else byCode.set(key, [row]);
  }

  function rowFor(id: string, fallback: string, code: string | null, term: string | null) {
    let row = sources.get(id);
    if (!row) {
      row = { id, aliases: [], code, fallback, term, component: null, grades: null, materials: null, completed: 0, overdue: [], upcoming: [] };
      sources.set(id, row);
    }
    row.code ??= code;
    row.term ??= term;
    addCode(row, code);
    return row;
  }

  for (const course of input.grades?.courses ?? []) {
    const term = cleanTerm(course.term === undefined ? input.grades?.term : course.term);
    rowFor(isHuskyctId(course.id) ? huskyctKey(course.id) : `grades:${course.id}`, course.id, course.code, term).grades = course;
  }

  const materials = input.materials?.courses ?? [];
  // Authoritative IDs go in first. A folder without an ID can join an existing
  // course by code and term only if the match is unique.
  for (const course of materials) {
    if (!isHuskyctId(course.id)) continue;
    const term = cleanTerm(course.term === undefined ? input.materials?.term : course.term);
    rowFor(huskyctKey(course.id), course.id, course.code, term).materials = course;
  }
  for (const course of materials) {
    if (isHuskyctId(course.id)) continue;
    const key = `materials:${materialsCourseKey(course)}`;
    const term = cleanTerm(course.term === undefined ? input.materials?.term : course.term);
    const matches = (byCode.get(codeKey(course.code)) ?? []).filter((candidate) => sameTerm(candidate.term, term));
    if (matches.length === 1 && !matches[0].materials) {
      matches[0].materials = course;
      matches[0].term ??= term;
      matches[0].aliases.push(key);
    } else rowFor(key, course.id, course.code, term).materials = course;
  }

  const localCounts = new Map<string, number>();
  for (const course of input.local) {
    const key = codeKey(course.code);
    localCounts.set(key, (localCounts.get(key) ?? 0) + 1);
  }
  for (const course of input.local) {
    const code = codeKey(course.code);
    if (!code) continue;
    const id = `local:${course.id}`;
    const term = input.preferences.get(id)?.term ?? null;
    const matches = (byCode.get(code) ?? []).filter((candidate) => sameTerm(candidate.term, term));
    const match = localCounts.get(code) === 1 && matches.length === 1 ? matches[0] : null;
    const row = match ?? rowFor(id, course.code, course.code, term);
    if (match) row.aliases.push(id);
    row.component = course.component;
    local.set(course.id, row);
  }

  let unassigned = 0;
  const now = input.now.valueOf();
  const taskOnly = new Map<string, CourseSources>();
  for (const task of input.tasks) {
    if (!isDeadline(task)) continue;
    const done = input.completedIds.has(task.id);
    const dueAt = dueTimestamp(task);
    if (dueAt === null) continue;
    const { label, localId } = input.taskCourse(task);
    const code = codeKey(label?.code ?? null);
    if (!code) {
      if (!done) unassigned++;
      continue;
    }
    const candidates = byCode.get(code) ?? [];
    let row = (localId ? local.get(localId) : undefined) ?? (candidates.length === 1 ? candidates[0] : taskOnly.get(code));
    if (!row) {
      row = rowFor(`code:${code}`, code, label?.code ?? null, null);
      taskOnly.set(code, row);
    }
    if (done) row.completed++;
    else (dueAt < now ? row.overdue : row.upcoming).push({ task, dueAt });
  }

  const gradeChanges = new Map<string, number>();
  for (const change of input.grades?.changes ?? []) gradeChanges.set(change.courseId, (gradeChanges.get(change.courseId) ?? 0) + 1);

  return {
    unassigned,
    courses: [...sources.values()].map((row) => {
      const code = codeKey(row.code);
      const aliases = byCode.get(code)?.length === 1 ? [...row.aliases, `code:${code}`] : row.aliases;
      const inherited = aliases.map((id) => input.preferences.get(id)).find((preference) => preference !== undefined);
      const preference = input.preferences.get(row.id) ?? inherited ?? DEFAULT_PREFERENCE;
      const { grades, materials } = row;
      return {
        id: row.id, label: row.code ?? row.fallback, title: code ? input.titleForCode(code) : null,
        term: preference.term ?? row.term, component: row.component, preference,
        grades: grades ? { id: grades.id, summary: summarizeCourse(grades), changes: gradeChanges.get(grades.id) ?? 0 } : null,
        materials: materials ? {
          id: materialsCourseKey(materials), count: materials.files.length + materials.links.length + materials.tools.length,
          syllabus: [...materials.files, ...materials.links].some((item) => isSyllabus(item.title, item.path)),
        } : null,
        completed: row.completed, overdue: row.overdue.sort(orderDeadline), upcoming: row.upcoming.sort(orderDeadline),
      };
    }),
  };
}

export type CourseFilters = { search: string; term: string; scope: "all" | "pinned" | "deadlines" };
export const ALL_COURSES: CourseFilters = { search: "", term: "", scope: "all" };
type CourseGroup = { key: string; term: string | null; courses: CourseWorkspaceRow[] };

function termOrder(term: string | null): number {
  const match = /^(spring|summer|fall|winter)\s+(\d{4})$/i.exec(term ?? "");
  return match ? Number(match[2]) * 4 + ["winter", "spring", "summer", "fall"].indexOf(match[1].toLowerCase()) : 0;
}

export function groupCourses(rows: CourseWorkspaceRow[], filters: CourseFilters, locale: string): CourseGroup[] {
  const words = filters.search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const compare = new Intl.Collator(locale, { numeric: true, sensitivity: "base" }).compare;
  const groups = new Map<string, CourseGroup>();
  for (const course of rows) {
    const key = course.term ? `term:${course.term.toLowerCase()}` : "unspecified";
    if (filters.term && key !== filters.term) continue;
    if (filters.scope === "pinned" && !course.preference.pinned) continue;
    if (filters.scope === "deadlines" && !course.overdue.length && !course.upcoming.length) continue;
    const label = course.label.toLowerCase();
    const search = [label, label.replace(/[ -]/g, ""), course.title, course.component, course.term].join(" ").toLowerCase();
    if (!words.every((word) => search.includes(word))) continue;
    const group = groups.get(key) ?? { key, term: course.term, courses: [] };
    group.courses.push(course);
    groups.set(key, group);
  }
  for (const group of groups.values()) group.courses.sort((a, b) => (
    Number(b.preference.pinned) - Number(a.preference.pinned) || compare(a.label, b.label) || compare(a.id, b.id)
  ));
  return [...groups.values()].sort((a, b) => (
    Number(!a.term) - Number(!b.term) || termOrder(b.term) - termOrder(a.term) || compare(a.term ?? "", b.term ?? "")
  ));
}
