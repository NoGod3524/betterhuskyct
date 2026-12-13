import { eventUid, isDeadline, type CalendarTask } from "./calendar-types.ts";
import { isCalendarTask } from "./calendar-task.ts";
import { dueTimestamp } from "./date-utils.ts";
import type { GradesSnapshot } from "./grades.ts";
import { isRecord } from "./is-record.ts";
import type { SyncPayload } from "./sync.ts";
import { autoDoneTasks } from "./task-status.ts";
import type { TermStore } from "./terms.ts";

export { dueTimestamp };
export const REMINDER_WINDOW_HOURS = 24;

/** Tasks due between now and `windowHours` from now, soonest first. */
export function dueSoonTasks(
  tasks: CalendarTask[],
  now: Date = new Date(),
  windowHours: number = REMINDER_WINDOW_HOURS,
): CalendarTask[] {
  const from = now.valueOf();
  const to = from + windowHours * 60 * 60 * 1000;

  return tasks
    .filter((task) => {
      if (!isDeadline(task)) return false;
      const due = dueTimestamp(task);
      return due !== null && due >= from && due <= to;
    })
    .sort((left, right) => (dueTimestamp(left) ?? 0) - (dueTimestamp(right) ?? 0));
}

/** The extension needs no announcement text, notes, file contents or grades from the page. */
export type ReminderRow = {
  uid: string;
  due: number;
  observed?: number;
  override?: boolean;
  blocked?: boolean;
  reopened?: boolean;
};
export type ReminderView = { rows: ReminderRow[]; archived: string[]; archivedTerms?: string[] };
export type ReminderHours = 0 | 2 | 24;
export const validHours = (value: unknown): value is ReminderHours => value === 0 || value === 2 || value === 24;

export function reminderView(
  originals: CalendarTask[], current: CalendarTask[], hidden: CalendarTask[],
  done: Set<string>, reopened: Set<string>, terms: TermStore,
): ReminderView {
  const raw = new Map(originals.map((task) => [task.id, task]));
  const rows: ReminderRow[] = [];
  function add(task: CalendarTask, invisible: boolean) {
    const due = dueTimestamp(task);
    if (!isDeadline(task) || due === null) return;
    const source = raw.get(task.id) ?? task;
    const term = task.sourceCourseId && terms.courses[task.sourceCourseId];
    rows.push({
      uid: eventUid(source), due,
      ...(source.observedAt ? { observed: Date.parse(source.observedAt) } : {}),
      ...(due !== dueTimestamp(source) ? { override: true } : {}),
      ...(invisible || done.has(task.id) || (term && terms.archived[term]) ? { blocked: true } : {}),
      ...(reopened.has(task.id) ? { reopened: true } : {}),
    });
  }
  for (const task of current) add(task, false);
  for (const task of hidden) add(task, true);
  const archived = Object.keys(terms.courses).filter((id) => terms.archived[terms.courses[id]]);
  const archivedTerms = Object.keys(terms.archived).filter((term) => terms.archived[term]);
  return { rows, archived, ...(archivedTerms.length ? { archivedTerms } : {}) };
}

/** The page only supplies local decisions and deadlines. Reject a malformed replacement as a whole. */
export function parseReminderView(value: unknown): ReminderView | null {
  if (!isRecord(value) || !Array.isArray(value.rows) || value.rows.length > 10000 ||
      !Array.isArray(value.archived) || value.archived.length > 1000 ||
      !value.archived.every((id) => typeof id === "string" && id.length <= 100 && /^_\d+_\d+$/.test(id))) return null;
  const archivedTerms = value.archivedTerms ?? [];
  if (!Array.isArray(archivedTerms) || archivedTerms.length > 400 ||
      !archivedTerms.every((term) => typeof term === "string" && /^1\d{2}[1358]$/.test(term))) return null;
  const rows: ReminderRow[] = [];
  for (const row of value.rows) {
    if (!isRecord(row) || typeof row.uid !== "string" || !row.uid || row.uid.length > 1024 ||
        typeof row.due !== "number" || !Number.isSafeInteger(row.due) || Math.abs(row.due) > 8.64e15 ||
        (row.observed !== undefined && !Number.isSafeInteger(row.observed)) ||
        [row.blocked, row.reopened, row.override].some((flag) => flag !== undefined && typeof flag !== "boolean")) return null;
    rows.push({ uid: row.uid, due: row.due, blocked: row.blocked === true, reopened: row.reopened === true,
      override: row.override === true, observed: typeof row.observed === "number" ? row.observed : 0 });
  }
  return { rows, archived: value.archived, archivedTerms };
}

export type Receipt = { uid: string; due: number };
type Reading = { tasks: Pick<SyncPayload, "feeds" | "completedIds" | "doneByHuskyct" | "reopened" | "courseTerms">; grades: GradesSnapshot | null };

/** Merge manual and background readings by source identity. A newer sync may move a
 * deadline, but it cannot undo a local edit, hide, completion or term archive. */
export function planReminders(
  snapshot: Reading | null, view: ReminderView | null, receipts: Receipt[], hours: ReminderHours, now: number,
) {
  const archived = new Set(view?.archived);
  for (const [id, term] of Object.entries(snapshot?.tasks.courseTerms ?? {})) {
    if (view?.archivedTerms?.includes(term)) archived.add(id);
  }
  const active = (id: string) => !archived.has(id);
  const tasks = snapshot?.tasks.feeds.flatMap((feed) => feed.events).filter(isCalendarTask) ?? [];
  const graded = autoDoneTasks(tasks, snapshot?.grades ?? null, (task) => task.course, active);
  const completed = new Set(snapshot?.tasks.completedIds);
  const reopened = new Set(snapshot?.tasks.reopened);
  const rows = new Map(view?.rows.map((row) => [row.uid, row]));
  for (const task of tasks) {
    if (!isDeadline(task)) continue;
    const uid = eventUid(task);
    const page = rows.get(uid);
    const due = dueTimestamp(task);
    if (due === null) continue;
    const keepLocal = page && (page.override || (page.observed ?? 0) > (task.observedAt ? Date.parse(task.observedAt) : 0));
    const submitted = graded.has(task.id) || !!snapshot?.tasks.doneByHuskyct?.[task.id];
    const blocked = page?.blocked || !!(task.sourceCourseId && archived.has(task.sourceCourseId)) ||
      completed.has(task.id) || (submitted && !page?.reopened && !reopened.has(task.id));
    rows.set(uid, { uid, due: keepLocal ? page.due : due, blocked });
  }

  const kept = receipts.filter((row) => row.due > now);
  const sent = new Set(kept.map((row) => JSON.stringify([row.uid, row.due])));
  const ready: Receipt[] = [];
  let next: number | null = null;
  for (const { uid, due, blocked } of rows.values()) {
    if (!hours || blocked || due <= now || sent.has(JSON.stringify([uid, due]))) continue;
    const when = due - hours * 3_600_000;
    if (when <= now) ready.push({ uid, due });
    else if (next === null || when < next) next = when;
  }
  return { ready, kept, next };
}
