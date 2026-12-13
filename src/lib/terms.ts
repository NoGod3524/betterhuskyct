import type { Announcement } from "./announcements.ts";
import type { CalendarTask } from "./calendar-types.ts";
import type { ChangeEntry } from "./changes.ts";
import type { GradesSnapshot } from "./grades.ts";
import { isRecord } from "./is-record.ts";
import type { MaterialsIndex } from "./materials.ts";

export const TERMS_KEY = "huskypilot.terms.v1";
export function withTerm(path: string, term: string | null): string {
  return term && isTerm(term) && path.startsWith("/courses")
    ? path + (path.includes("?") ? "&" : "?") + "term=" + term : path;
}

export type CourseTerms = Record<string, string>;
export type TermStore = {
  version: 1;
  courses: CourseTerms;
  /** Explicit false keeps a local restore authoritative when merging an older backup. */
  archived: Record<string, boolean>;
};

export const isTerm = (value: unknown): value is string => typeof value === "string" && /^1\d{2}[1358]$/.test(value);

export function parseCourseTerms(value: unknown): CourseTerms {
  if (!isRecord(value)) return {};
  const result: CourseTerms = {};
  for (const [id, term] of Object.entries(value).slice(0, 1000)) {
    if (id.length <= 100 && /^_\d+_\d+$/.test(id) && isTerm(term)) result[id] = term;
  }
  return result;
}

export function parseTerms(raw: string | null): TermStore {
  const empty: TermStore = { version: 1, courses: {}, archived: {} };
  try {
    const value: unknown = JSON.parse(raw || "null");
    if (!isRecord(value) || value.version !== 1) return empty;
    const archived: Record<string, boolean> = {};
    if (isRecord(value.archived)) {
      for (const [term, flag] of Object.entries(value.archived)) {
        if (isTerm(term) && typeof flag === "boolean") archived[term] = flag;
      }
    }
    return { version: 1, courses: parseCourseTerms(value.courses), archived };
  } catch {
    return empty;
  }
}

/** A late background delivery may identify older rows, never undo a student's archive choice. */
export function mergeTerms(store: TermStore, incoming: CourseTerms): TermStore {
  return { ...store, courses: { ...parseCourseTerms(incoming), ...store.courses } };
}

/** Same campus cutoffs as the standalone helper. This only suggests an archive, never applies it. */
export function campusTerm(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const month = part("month");
  const season = month === 1 && part("day") <= 21 ? 1 : month <= 5 ? 3 : month <= 7 ? 5 : 8;
  return String(1000 + (part("year") % 100) * 10 + season);
}

export type TermScope = {
  selected: string | null;
  includes: (courseId?: string | null) => boolean;
  includesChange: (entry: ChangeEntry) => boolean;
};

/** Legacy grade and file change IDs encode a source ID even when their references only name the item. */
function changeCourse(entry: ChangeEntry): string | undefined {
  if (entry.kind !== "grade" && entry.kind !== "file-new") return;
  try {
    const parts: unknown = JSON.parse(entry.id.slice(entry.kind.length + 1));
    if (Array.isArray(parts) && typeof parts[0] === "string") return parts[0].replace(/^id:/, "");
  } catch { /* Unrecognized history stays in the active view. */ }
}

/** Keep source data intact for sync, backup and restoring an archived semester. */
export function projectTerm(
  store: TermStore, selected: string | null, tasks: CalendarTask[], hiddenTasks: CalendarTask[], announcements: Announcement[],
) {
  const includes = (courseId?: string | null) => {
    const term = courseId ? store.courses[courseId] : undefined;
    return selected ? term === selected : !term || !store.archived[term];
  };
  const filtering = selected !== null || Object.values(store.archived).some(Boolean);
  const sources = new Map<string, string>();
  if (filtering) {
    for (const rows of [tasks, hiddenTasks, announcements]) {
      for (const row of rows) if (row.sourceCourseId) sources.set(row.id, row.sourceCourseId);
    }
  }
  const scope: TermScope = {
    selected,
    includes,
    includesChange: (entry) => !filtering || includes(entry.sourceCourseId ?? changeCourse(entry) ?? sources.get(entry.ref?.id ?? "")),
  };
  const visible = (row: { sourceCourseId?: string }) => includes(row.sourceCourseId);
  return {
    scope,
    tasks: filtering ? tasks.filter(visible) : tasks,
    hiddenTasks: filtering ? hiddenTasks.filter(visible) : hiddenTasks,
    announcements: filtering ? announcements.filter(visible) : announcements,
  };
}

export function scopedGrades(snapshot: GradesSnapshot | null, scope: TermScope): GradesSnapshot | null {
  if (!snapshot) return null;
  return {
    ...snapshot,
    courses: snapshot.courses.filter((row) => scope.includes(row.id)),
    changes: snapshot.changes?.filter((row) => scope.includes(row.courseId)),
  };
}

export function scopedMaterials(index: MaterialsIndex | null, scope: TermScope): MaterialsIndex | null {
  return index && { ...index, courses: index.courses.filter((row) => scope.includes(row.id)) };
}
