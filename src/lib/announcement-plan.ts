import {
  announcementBatches, announcementKey, announcementSignature, suggestionId,
  type PlanState, type Suggestion,
} from "./ai-plan.ts";
import { extractCandidates, isAddable, type Candidate } from "./announcement-actions.ts";
import { dayKey } from "./announcement-dates.ts";
import { dismiss, markAdded, type Decisions } from "./announcement-decisions.ts";
import type { Announcement } from "./announcements.ts";
import type { VersionStore } from "./announcement-versions.ts";
import { isDeadline, type CalendarTask } from "./calendar-types.ts";
import { localDay, taskDate } from "./date-utils.ts";
import type { UndatedTodo } from "./undated-todos.ts";

export type AnnouncementActions = {
  owner: "rules" | "queued" | "read";
  open: Candidate[];
  dismissed: Candidate[];
  pending: number;
  added: boolean;
};

export function ruleActions(candidates: Candidate[], decisions: Decisions): AnnouncementActions {
  const open = candidates.filter((item) => !decisions.dismissed[item.id]);
  return {
    owner: "rules", open,
    dismissed: candidates.filter((item) => decisions.dismissed[item.id]),
    pending: open.filter((item) => !decisions.added[item.id] && isAddable(item)).length,
    added: open.some((item) => !!decisions.added[item.id]),
  };
}

const words = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\bhw(?=\s*#?\d|\b)/g, "homework")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const day = (item: Candidate) => item.date ? dayKey(item.date) : null;

type Work = { title: string; course: string | null; sourceCourseId?: string; date: string | null };

function sameCourse(left: Work, right: Work): boolean {
  if (left.sourceCourseId && right.sourceCourseId) return left.sourceCourseId === right.sourceCourseId;
  const code = (value: string | null) => words(value ?? "").replaceAll(" ", "");
  return !!code(left.course) && code(left.course) === code(right.course);
}

const workKey = (item: Work) => JSON.stringify([words(item.title), item.date]);

/** Never use a shared day or a fuzzy title alone to settle a different item in the same message. */
export function matchingCandidate(item: Suggestion, candidates: Candidate[]): Candidate | undefined {
  const matches = candidates.filter((candidate) => {
    if (candidate.announcementId !== item.announcementId || !isAddable(candidate)) return false;
    if (candidate.date && day(candidate) !== item.date) return false;
    if (candidate.time && item.time && candidate.time !== item.time) return false;
    const title = words(candidate.title);
    const name = words(item.title);
    const evidence = words(item.evidence);
    const sentence = words(candidate.sentence);
    if (title === name) return true;
    // Keep numeric tokens intact, e.g. Quiz 3 and Quiz 30 are separate.
    if (/\d/.test(title) && /\d/.test(name) && !(" " + name + " ").includes(" " + title + " ")) return false;
    return !!evidence && (sentence === evidence || (evidence.length >= 8 && sentence.includes(evidence) &&
      (" " + evidence + " ").includes(" " + title + " ")));
  });
  return matches.length === 1 ? matches[0] : undefined;
}

export function announcementCandidates(rows: Announcement[]) {
  return new Map(rows.map((row) => [row.id, extractCandidates(row)]));
}

export function savedWork(tasks: CalendarTask[], undated: UndatedTodo[]) {
  const index = new Map<string, Work[]>();
  const ids = new Set<string>();
  function remember(item: Work & { id: string }) {
    ids.add(item.id);
    const key = workKey(item);
    const rows = index.get(key) ?? [];
    rows.push(item);
    index.set(key, rows);
  }
  for (const task of tasks) if (isDeadline(task)) remember({ ...task, date: localDay(taskDate(task)) });
  for (const todo of undated) remember({ ...todo, date: null });
  return { ids, has: (item: Work) => index.get(workKey(item))?.some((task) => sameCourse(task, item)) ?? false };
}

type Link = { announcement: Announcement; candidate?: Candidate };

/** Resolve one owner for each revision, shared by the filter, announcement panel and AI queue. */
export function announcementPlan(
  announcements: Announcement[], candidates: Map<string, Candidate[]>, state: PlanState,
  decisions: Decisions, work: ReturnType<typeof savedWork>, available: boolean, interrupted: boolean,
) {
  const enabled = available && state.enabled;
  const queued = new Set(enabled && !interrupted ? announcementBatches(announcements, state).flatMap((batch) => batch.ids) : []);
  const byId = new Map(announcements.map((row) => [row.id, row]));
  const panels = new Map<string, AnnouncementActions>();
  const links = new Map<string, Link>();
  const additions = new Map<string, Decisions["added"][string][]>();
  for (const entry of Object.values(decisions.added)) {
    const linked = additions.get(entry.announcementId) ?? [];
    linked.push(entry);
    additions.set(entry.announcementId, linked);
  }
  // A moved date for an existing task is handled by the change notice. Do not offer a second task.
  function alreadyLinked(id: string, title: string, date: string | null) {
    const items = candidates.get(id) ?? [];
    return additions.get(id)?.some((entry) => {
      if (words(entry.title) !== words(title)) return false;
      if (entry.day === date) return true;
      if (!entry.day || !date || !work.ids.has(entry.taskId)) return false;
      const named = items.filter((item) => words(item.title) === words(title));
      return named.length === 1 && day(named[0]) === date;
    }) ?? false;
  }
  for (const row of announcements) {
    const key = announcementKey(row.id);
    const signature = announcementSignature(row);
    const read = state.read[key] === signature;
    const owned = enabled && read;
    const waiting = queued.has(row.id) && state.failed[key]?.signature !== signature;
    const items = candidates.get(row.id) ?? [];
    const visible = items.filter((candidate) => {
      if (decisions.added[candidate.id] || decisions.dismissed[candidate.id] || !isAddable(candidate)) return true;
      const target = { title: candidate.title, course: row.courseCode, sourceCourseId: row.sourceCourseId, date: day(candidate) };
      // Older plans have verdicts but no explicit link to the corresponding rule.
      if (read && !decisions.restored?.[candidate.id] && state.decided[suggestionId(row.courseCode, candidate.title, target.date)]) return false;
      return !work.has(target) && !alreadyLinked(row.id, candidate.title, target.date);
    });
    const panel = ruleActions(visible, decisions);
    if (owned || waiting) {
      panel.owner = owned ? "read" : "queued";
      panel.pending = 0;
      panel.added ||= additions.has(row.id);
    }
    panels.set(row.id, panel);
  }
  const pending = state.pending.filter((item) => {
    if (item.from !== "announcement") return true;
    if (!available || work.has(item)) return false;
    if (!item.announcementId) return true;
    const announcement = byId.get(item.announcementId);
    const panel = panels.get(item.announcementId);
    // A prior revision cannot keep competing with the replacement being read.
    if (!announcement || !panel || panel.owner !== "read") return false;
    const candidate = matchingCandidate(item, candidates.get(announcement.id) ?? []);
    if (candidate && (decisions.dismissed[candidate.id] || decisions.added[candidate.id])) return false;
    if (alreadyLinked(announcement.id, item.title, item.date)) return false;
    links.set(item.id, { announcement, candidate });
    panel.pending++;
    return true;
  });
  return { panels, pending, links };
}

/** Keep the original announcement and sentence for the existing teacher-change notices. */
export function linkPlanChoices(
  current: Decisions, links: Map<string, Link>, versions: VersionStore, suggestions: Suggestion[],
  choices: Map<string, string | null>, dismissed: string[], now: string,
): Decisions {
  let next = current;
  for (const suggestion of suggestions) {
    const link = links.get(suggestion.id);
    if (!link) continue;
    const { announcement, candidate } = link;
    if (choices.has(suggestion.id)) {
      const date = choices.get(suggestion.id) ?? null;
      next = markAdded(next, candidate?.id ?? suggestion.id, {
        announcementId: announcement.id, sentence: candidate?.sentence || suggestion.evidence || announcement.title,
        taskKind: date ? "event" : "undated", taskId: date ? "custom-" + suggestion.id : suggestion.id,
        day: date, title: suggestion.title, addedAt: now, versionAt: versions[announcement.id]?.at(-1)?.at ?? null,
      });
    } else if (candidate && dismissed.includes(suggestion.id)) {
      next = dismiss(next, candidate.id);
    }
  }
  return next;
}
