import type { Announcement } from "./announcements.ts";
import { contentHash } from "./content-hash.ts";
import { cleanSummary, isNotAToDo, PLAN_ITEM_KINDS, type PlanAnnouncement, type PlanItem } from "./plan-models.ts";
import type { ProviderId, SummaryLocale } from "./summary-models.ts";
import { isRecord } from "./is-record.ts";
import { writeStorageBatch } from "./storage-batch.ts";

/**
 * The page's side of finding dates with a model: what has been read, what was
 * found, and what the student has said about it.
 *
 * A model reads each syllabus once and each announcement once; what it finds
 * waits in a list until the student adds it or lets it go. Nothing goes into
 * the calendar without that, and something let go is not offered again.
 */

export const PLAN_ENDPOINT = "/api/plan/extract";
export const PLAN_STORAGE_KEY = "huskypilot.aiPlan.v1";
/** Results are separate from the original permission key, so a late answer cannot turn AI on. */
export const PLAN_DATA_KEY = "huskypilot.aiPlanData.v1";

/** On turning this on, announcements older than this are history, not news to plan around. */
export const ANNOUNCEMENT_LOOKBACK_DAYS = 30;
const MAX_BATCH_ANNOUNCEMENTS = 20;
const MAX_BATCH_CHARACTERS = 20_000;
/** A source that fails this often is left until it changes, so a broken file does not spend quota every visit. */
export const MAX_FAILURES = 2;
const MAX_DECIDED = 3000;
const MAX_PENDING = 400;

export type SuggestionSource = "syllabus" | "announcement";

export type Suggestion = PlanItem & {
  sourceCourseId?: string;
  id: string;
  course: string | null;
  from: SuggestionSource;
  /** The file's name, or the announcement's title. */
  fromLabel: string;
  foundAt: string;
  /** For one found in an announcement: which, so that reading it again can replace what it said before. */
  announcementId?: string;
};

/** A course's syllabus summed up, as the model wrote it; shown on the Materials page. */
export type SyllabusSummary = {
  text: string;
  /** The files it was read from. */
  files: string;
  locale: SummaryLocale;
  provider: ProviderId | null;
  at: string;
};

export type PlanState = {
  enabled: boolean;
  enabledAt: string | null;
  /** What each source looked like when it was read, by source key. */
  read: Record<string, string>;
  /** Failed reads of a source as it looks now. */
  failed: Record<string, { signature: string; count: number }>;
  pending: Suggestion[];
  /** What the student did with each suggestion, so a later read does not offer it again. */
  decided: Record<string, "added" | "dismissed">;
  /** Each course's syllabus summary, by HuskyCT course id. */
  summaries: Record<string, SyllabusSummary>;
  /**
   * What has been offered, waiting or decided, in brief, so the same thing
   * found again in another course's syllabus is not offered a second time.
   */
  offered: OfferedItem[];
};

/** Enough of a suggestion to tell whether a later find is the same thing. */
export type OfferedItem = Pick<Suggestion, "kind" | "title" | "date" | "course" | "sourceCourseId">;

const MAX_OFFERED = 1000;

export const EMPTY_PLAN_STATE: PlanState = {
  enabled: false,
  enabledAt: null,
  read: {},
  failed: {},
  pending: [],
  decided: {},
  summaries: {},
  offered: [],
};

const PROVIDER_IDS: readonly string[] = ["glm", "gemini", "groq"];

function parseOffered(value: unknown): OfferedItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-MAX_OFFERED).flatMap((entry) => {
    if (!isRecord(entry) || typeof entry.title !== "string" || !entry.title) return [];
    if (!(PLAN_ITEM_KINDS as readonly unknown[]).includes(entry.kind)) return [];
    if (entry.date !== null && (typeof entry.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date))) return [];
    if (entry.course !== null && typeof entry.course !== "string") return [];
    return [{
      kind: entry.kind as PlanItem["kind"],
      title: entry.title,
      date: entry.date,
      course: entry.course,
      ...(typeof entry.sourceCourseId === "string" && /^_\d+_\d+$/.test(entry.sourceCourseId) ? { sourceCourseId: entry.sourceCourseId } : {}),
    }];
  });
}

function parseSummaries(value: unknown): Record<string, SyllabusSummary> {
  if (!isRecord(value)) return {};
  const summaries: Record<string, SyllabusSummary> = {};
  for (const [courseId, entry] of Object.entries(value)) {
    if (!isRecord(entry)) continue;
    const locale = entry.locale === "zh-CN" ? "zh-CN" : entry.locale === "en" ? "en" : null;
    // Checked as the model's answer is, so storage cannot hold what the page would not show.
    const text = locale ? cleanSummary(entry.text, null) : null;
    if (!text || !locale || typeof entry.files !== "string" || typeof entry.at !== "string") continue;
    summaries[courseId] = {
      text,
      files: entry.files,
      locale,
      provider: PROVIDER_IDS.includes(entry.provider as string) ? (entry.provider as ProviderId) : null,
      at: entry.at,
    };
  }
  return summaries;
}

function stringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function parseSuggestion(value: unknown): Suggestion | null {
  if (!isRecord(value)) return null;
  const { id, title, date, time, kind, evidence, source, course, from, fromLabel, foundAt } = value;
  if (typeof id !== "string" || typeof title !== "string" || !title) return null;
  if (date !== null && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))) return null;
  if (time !== null && (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time))) return null;
  if (!(PLAN_ITEM_KINDS as readonly unknown[]).includes(kind)) return null;
  if (from !== "syllabus" && from !== "announcement") return null;
  if (course !== null && typeof course !== "string") return null;
  return {
    id,
    title,
    date: date as string | null,
    time: time as string | null,
    kind: kind as PlanItem["kind"],
    evidence: typeof evidence === "string" ? evidence : "",
    source: typeof source === "number" ? source : null,
    course: course as string | null,
    from,
    fromLabel: typeof fromLabel === "string" ? fromLabel : "",
    foundAt: typeof foundAt === "string" ? foundAt : new Date(0).toISOString(),
    ...(typeof value.announcementId === "string" ? { announcementId: value.announcementId } : {}),
    ...(typeof value.sourceCourseId === "string" && /^_\d+_\d+$/.test(value.sourceCourseId) ? { sourceCourseId: value.sourceCourseId } : {}),
  };
}

export function parsePlanState(raw: string | null): PlanState {
  if (!raw) return EMPTY_PLAN_STATE;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return EMPTY_PLAN_STATE;
    const failed: PlanState["failed"] = {};
    if (isRecord(parsed.failed)) {
      for (const [key, entry] of Object.entries(parsed.failed)) {
        if (isRecord(entry) && typeof entry.signature === "string" && typeof entry.count === "number") {
          failed[key] = { signature: entry.signature, count: entry.count };
        }
      }
    }
    const decided: PlanState["decided"] = {};
    for (const [id, verdict] of Object.entries(stringMap(parsed.decided))) {
      if (verdict === "added" || verdict === "dismissed") decided[id] = verdict;
    }
    const restored: PlanState = {
      enabled: parsed.enabled === true,
      enabledAt: typeof parsed.enabledAt === "string" ? parsed.enabledAt : null,
      read: stringMap(parsed.read),
      failed,
      pending: (Array.isArray(parsed.pending) ? parsed.pending : []).flatMap((entry) => {
        const suggestion = parseSuggestion(entry);
        return suggestion ? [suggestion] : [];
      }),
      decided,
      summaries: parseSummaries(parsed.summaries),
      offered: parseOffered(parsed.offered),
    };
    // Lists made before duplicates were merged are merged on the way in.
    const pending = tidyPending(restored.pending);
    const same = (a: OfferedItem, b: OfferedItem) =>
      a.kind === b.kind && a.title === b.title && a.date === b.date && a.course === b.course && a.sourceCourseId === b.sourceCourseId;
    const missing = pending.map(brief).filter((item) => !restored.offered.some((other) => same(item, other)));
    return { ...restored, pending, offered: [...restored.offered, ...missing].slice(-MAX_OFFERED) };
  } catch {
    return EMPTY_PLAN_STATE;
  }
}

function storedPlanData(storage: Pick<Storage, "getItem">) {
  return storage.getItem(PLAN_DATA_KEY) ?? storage.getItem(PLAN_STORAGE_KEY);
}

/** A calendar refresh only needs accepted days off, not summaries or a re-merged review queue. */
export function legacyDaysOff(storage: Pick<Storage, "getItem">): Set<string> {
  const ids = new Set<string>();
  try {
    const raw = storedPlanData(storage);
    if (!raw) return ids;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || !isRecord(data.decided)) return ids;
    for (const item of parseOffered(data.offered)) {
      if (item.kind !== "no-class" || item.sourceCourseId) continue;
      const id = suggestionId(item.course, item.title, item.date);
      if (data.decided[id] === "added") ids.add(id);
    }
  } catch {
    // A missing or unreadable plan must leave the calendar alone.
  }
  return ids;
}

export function restorePlanState(storage: Pick<Storage, "getItem">): PlanState {
  try {
    const state = parsePlanState(storedPlanData(storage));
    // Read permission last. Legacy installations keep their choice without a migration write.
    const permission = parsePlanState(storage.getItem(PLAN_STORAGE_KEY));
    return { ...state, enabled: permission.enabled, enabledAt: permission.enabledAt ?? state.enabledAt };
  } catch {
    return EMPTY_PLAN_STATE;
  }
}

export function savePlanState(storage: Pick<Storage, "setItem">, state: PlanState): void {
  // The oldest verdicts go first when there are too many; they are for sources long since read.
  const decided = Object.entries(state.decided);
  const { enabled, ...data } = state;
  void enabled;
  const trimmed = {
    ...data,
    offered: state.offered.slice(-MAX_OFFERED),
    pending: state.pending.slice(0, MAX_PENDING),
    decided: Object.fromEntries(decided.slice(Math.max(0, decided.length - MAX_DECIDED))),
  };
  storage.setItem(PLAN_DATA_KEY, JSON.stringify(trimmed));
}

/** From the Turn on button, after the choice has actually been saved. */
export function saveSwitchedOn(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, state: PlanState): void {
  writeStorageBatch(storage, (staged) => {
    savePlanState(staged, state);
    staged.setItem(PLAN_STORAGE_KEY, JSON.stringify({ enabled: true, enabledAt: state.enabledAt }));
  });
}

/**
 * Preserve legacy results while switching off. If writing is blocked, remove permission instead.
 * Returns false only when storage refuses that fallback too; result data cannot grant permission.
 */
export function saveSwitchedOff(storage: Pick<Storage, "setItem" | "removeItem">, state: PlanState): boolean {
  try {
    storage.setItem(PLAN_STORAGE_KEY, JSON.stringify({ ...state, enabled: false }));
    try { savePlanState(storage, state); } catch { /* permission is already off, even on a full disk */ }
    return true;
  } catch {
    try {
      storage.removeItem(PLAN_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }
}

/** Letters and digits only, lower case: "Mid-term 1 " and "midterm 1" are the same thing. */
function normalTitle(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

type CourseRef = Pick<Suggestion, "course" | "sourceCourseId">;

/** A course code can be reused by another section or semester. Two missing codes prove nothing. */
export function samePlanCourse(left: CourseRef, right: CourseRef): boolean {
  if (left.sourceCourseId && right.sourceCourseId) return left.sourceCourseId === right.sourceCourseId;
  const code = normalTitle(left.course?.normalize("NFKC") ?? "");
  return !!code && code === normalTitle(right.course?.normalize("NFKC") ?? "");
}

/** Keep the old code-based ID for sources without a HuskyCT course ID. */
export function suggestionId(course: string | null, title: string, date: string | null, sourceCourseId?: string): string {
  const key = sourceCourseId ?? (course ?? "").toLowerCase();
  return "ai-" + contentHash(`${key}|${normalTitle(title)}|${date ?? ""}`);
}

/** Words that say a day is off without saying which one: "No class", "Break", "Recess". */
const DAY_OFF_WORDS = new Set([
  "no", "class", "classes", "lecture", "lectures", "lab", "labs", "break", "recess", "holiday", "holidays",
  "day", "days", "off", "university", "campus", "closed", "closure", "cancelled", "canceled", "week",
  "observed", "the", "of", "and", "for", "on", "in",
]);

function dayNumber(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date) / 86_400_000;
}

function brief({ kind, title, date, course, sourceCourseId }: OfferedItem): OfferedItem {
  return { kind, title, date, course, ...(sourceCourseId ? { sourceCourseId } : {}) };
}

/**
 * Whether two days off are the same break. Every syllabus lists Thanksgiving,
 * each in its own words and some from its first day, some from the holiday
 * itself: within a week of each other and sharing a word that names the break
 * ("thanksgiving", "spring") is the same break. Two that name none, plain "No
 * class", are the same only on the same day.
 */
export function sameDayOff(left: OfferedItem, right: OfferedItem): boolean {
  if (left.kind !== "no-class" || right.kind !== "no-class" || !left.date || !right.date) return false;
  const apart = Math.abs(dayNumber(left.date) - dayNumber(right.date));
  if (apart > 7) return false;
  const named = (title: string) => new Set([...words(title)].filter((word) => !DAY_OFF_WORDS.has(word)));
  const a = named(left.title);
  const b = named(right.title);
  if (a.size === 0 || b.size === 0) return apart === 0;
  return [...a].some((word) => b.has(word));
}

/** Whether a find without a date is one the same course already has with a date. */
function datedElsewhere(undated: OfferedItem, dated: OfferedItem): boolean {
  return (
    undated.date === null &&
    dated.date !== null &&
    samePlanCourse(undated, dated) &&
    similarTitles(undated.title, dated.title)
  );
}

/** A day off with no day says nothing a calendar can use. */
function dayOffWithoutDay(item: Pick<PlanItem, "kind" | "date">): boolean {
  return item.kind === "no-class" && item.date === null;
}

/**
 * A list with its duplicates merged: one entry per break across courses, which
 * then belongs to none of them, and no undated entry for what has a dated one.
 */
export function tidyPending(pending: Suggestion[]): Suggestion[] {
  const kept: Suggestion[] = [];
  for (const suggestion of pending) {
    if (dayOffWithoutDay(suggestion) || isNotAToDo(suggestion)) continue;
    if (pending.some((other) => datedElsewhere(suggestion, other))) continue;
    const twin = kept.findIndex((other) => sameDayOff(suggestion, other));
    if (twin >= 0) {
      if (kept[twin].course !== suggestion.course) kept[twin] = { ...kept[twin], course: null, sourceCourseId: undefined };
      continue;
    }
    kept.push(suggestion);
  }
  return kept;
}

/**
 * Adds what a read found, leaving out what is already waiting or was already
 * decided — by id, and as the same thing in other words: a break another
 * course already listed, or an undated item the course has a date for. A
 * dated find takes the place of an undated one still waiting.
 */
export function addFound(
  state: PlanState,
  items: PlanItem[],
  meta: {
    course: string | null;
    from: SuggestionSource;
    fromLabel: (item: PlanItem) => string;
    foundAt: string;
    /** Which announcement an item came from, when it came from one. */
    announcementId?: (item: PlanItem) => string | null;
    sourceCourseId?: string;
  },
): PlanState {
  const known = new Set([...state.pending.map((suggestion) => suggestion.id), ...Object.keys(state.decided)]);
  let pending = state.pending;
  const offered = [...state.offered];
  let changed = false;
  for (const item of items) {
    if (dayOffWithoutDay(item)) continue;
    const id = suggestionId(meta.course, item.title, item.date, meta.sourceCourseId);
    if (known.has(id)) continue;
    // A pending 3.4.0 row can identify its section even though its ID used the code alone.
    // A legacy verdict has no such context, so keep the student's decision.
    if (meta.sourceCourseId) {
      const legacy = suggestionId(meta.course, item.title, item.date);
      if (known.has(legacy)) {
        const previous = pending.find((row) => row.id === legacy);
        if (!previous?.sourceCourseId || previous.sourceCourseId === meta.sourceCourseId) continue;
      }
    }
    const candidate = brief({ ...item, course: meta.course, sourceCourseId: meta.sourceCourseId });
    if (offered.some((other) => sameDayOff(candidate, other))) {
      // Another course's break too: the one waiting belongs to no single course.
      pending = pending.map((other) =>
        sameDayOff(candidate, other) && other.course !== meta.course ? { ...other, course: null, sourceCourseId: undefined } : other,
      );
      changed = true;
      continue;
    }
    if (offered.some((other) => datedElsewhere(candidate, other))) continue;
    known.add(id);
    if (item.date) pending = pending.filter((other) => !datedElsewhere(other, candidate));
    const announcementId = meta.announcementId?.(item) ?? null;
    pending = [
      ...pending,
      { ...item, id, course: meta.course, from: meta.from, fromLabel: meta.fromLabel(item), foundAt: meta.foundAt,
        ...(meta.sourceCourseId && /^_\d+_\d+$/.test(meta.sourceCourseId) ? { sourceCourseId: meta.sourceCourseId } : {}),
        ...(announcementId ? { announcementId } : {}) },
    ];
    offered.push(candidate);
    changed = true;
  }
  return changed ? { ...state, pending, offered } : state;
}

/**
 * What was waiting from announcements that have just been read again, taken away, so the new reading
 * replaces it and a date the teacher moved is not offered twice. What was already added or turned
 * down stays decided.
 */
export function supersede(state: PlanState, announcementIds: string[]): PlanState {
  if (announcementIds.length === 0) return state;
  const gone = new Set(announcementIds);
  const pending = state.pending.filter((suggestion) => !(suggestion.announcementId && gone.has(suggestion.announcementId)));
  if (pending.length === state.pending.length) return state;
  const removed = state.pending.filter((suggestion) => !pending.includes(suggestion));
  const matches = (suggestion: Suggestion, item: OfferedItem) =>
    suggestion.id === suggestionId(item.course, item.title, item.date, item.sourceCourseId) ||
    (suggestion.kind === item.kind && suggestion.title === item.title && suggestion.date === item.date && samePlanCourse(suggestion, item));
  const offered = state.offered.filter((item) =>
    state.decided[suggestionId(item.course, item.title, item.date, item.sourceCourseId)] ||
    pending.some((suggestion) => matches(suggestion, item)) ||
    !removed.some((suggestion) => matches(suggestion, item)),
  );
  return { ...state, pending, offered };
}

export function markRead(state: PlanState, key: string, signature: string): PlanState {
  const failed = { ...state.failed };
  delete failed[key];
  return { ...state, read: { ...state.read, [key]: signature }, failed };
}

export function markFailed(state: PlanState, key: string, signature: string): PlanState {
  const before = state.failed[key];
  const count = before && before.signature === signature ? before.count + 1 : 1;
  return { ...state, failed: { ...state.failed, [key]: { signature, count } } };
}

/** Whether a source still needs reading: never read as it is now, and not given up on. */
export function needsReading(state: PlanState, key: string, signature: string): boolean {
  if (state.read[key] === signature) return false;
  const failed = state.failed[key];
  return !(failed && failed.signature === signature && failed.count >= MAX_FAILURES);
}

export function decide(state: PlanState, verdicts: Record<string, "added" | "dismissed">): PlanState {
  return {
    ...state,
    pending: state.pending.filter((suggestion) => !(suggestion.id in verdicts)),
    decided: { ...state.decided, ...verdicts },
  };
}

export function syllabusKey(courseId: string): string {
  return `syllabus:${courseId}`;
}

/**
 * A syllabus is read again only when a different file, or a newer copy of it,
 * arrives — or when the page's language changes, since its summary is written
 * in that language. Version 3 rereads results that could have kept an older
 * file's summary after a dates-only response; dates already offered stay decided.
 */
export function syllabusSignature(files: Array<{ key: string; savedAt: string }>, locale: SummaryLocale): string {
  return `3|${locale}|${files.map((file) => `${file.key}@${file.savedAt}`).join("|")}`;
}

export function setSummary(state: PlanState, courseId: string, summary: SyllabusSummary | null): PlanState {
  if (!summary && !(courseId in state.summaries)) return state;
  const summaries = { ...state.summaries };
  if (summary) summaries[courseId] = summary;
  else delete summaries[courseId];
  return { ...state, summaries };
}

/**
 * What an announcement looked like when it was read: the title, body and posting time the model is
 * given. Its id is made from the course, title and posting time and does not change when the teacher
 * edits the text, so the id alone cannot say whether it has to be read again. The leading "2" is
 * this scheme; a read from before it carries "1" and is read once more, as a syllabus's was.
 */
export function announcementSignature(announcement: Pick<Announcement, "title" | "body" | "posted">): string {
  return "2|" + contentHash([announcement.title.slice(0, 200), announcement.body, announcement.posted?.slice(0, 120) ?? ""].join("\u0000"));
}

export function announcementKey(id: string): string {
  return `announcement:${id}`;
}

export type AnnouncementBatch = { course: string | null; ids: string[]; signatures: string[]; announcements: PlanAnnouncement[] };

/**
 * The announcements still to read, by course, newest first, in batches small
 * enough for one request. Those from before the lookback are not read: they
 * are what was already there when this was turned on.
 */
export function announcementBatches(announcements: Announcement[], state: PlanState): AnnouncementBatch[] {
  const since = state.enabledAt ? Date.parse(state.enabledAt) - ANNOUNCEMENT_LOOKBACK_DAYS * 86_400_000 : -Infinity;
  const byCourse = new Map<string | null, Announcement[]>();
  for (const announcement of announcements) {
    if (!needsReading(state, announcementKey(announcement.id), announcementSignature(announcement))) continue;
    if (Date.parse(announcement.announced) < since) continue;
    const key = announcement.sourceCourseId ?? announcement.courseCode;
    const list = byCourse.get(key) ?? [];
    list.push(announcement);
    byCourse.set(key, list);
  }

  const batches: AnnouncementBatch[] = [];
  for (const list of byCourse.values()) {
    const course = list[0].courseCode;
    list.sort((left, right) => (left.announced < right.announced ? 1 : left.announced > right.announced ? -1 : 0));
    let batch: AnnouncementBatch = { course, ids: [], signatures: [], announcements: [] };
    let characters = 0;
    for (const announcement of list) {
      const item = { title: announcement.title.slice(0, 200), body: announcement.body, posted: announcement.posted?.slice(0, 120) ?? null };
      const size = item.title.length + item.body.length;
      if (batch.ids.length > 0 && (batch.ids.length >= MAX_BATCH_ANNOUNCEMENTS || characters + size > MAX_BATCH_CHARACTERS)) {
        batches.push(batch);
        batch = { course, ids: [], signatures: [], announcements: [] };
        characters = 0;
      }
      batch.ids.push(announcement.id);
      batch.signatures.push(announcementSignature(announcement));
      batch.announcements.push(item);
      characters += size;
    }
    if (batch.ids.length > 0) batches.push(batch);
  }
  return batches;
}

function words(title: string): Set<string> {
  return new Set(title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 1));
}

/** A shared subject or substring is too weak to preselect a dismissal (Quiz 1, 2, 10). */
export function similarTitles(left: string, right: string): boolean {
  const name = (title: string) => title.normalize("NFKC")
    .replace(/^\s*[A-Z]{2,6}[\s-]*\d{4}[A-Z]?\b(?=.+\w)/, "")
    .replace(/\s*\b(?:is\s+)?due\s*$/i, "")
    .replace(/\bhw(?=\s*#?\d|\b)/gi, "homework");
  const a = name(left);
  const b = name(right);
  const numbers = (title: string) => title.match(/\p{N}+/gu)?.join(",") ?? "";
  if (numbers(a) !== numbers(b)) return false;
  const key = normalTitle(a);
  if (!key) return false;
  if (key === normalTitle(b)) return true;
  // An undated "Final exam (cumulative)" can match "Final exam". Keep two
  // explicitly different qualifiers such as "(A)" and "(B)" apart.
  const withoutAside = (title: string) => normalTitle(title.replace(/\s*\([^()]*\)\s*$/, ""));
  return key === withoutAside(b) || normalTitle(b) === withoutAside(a);
}
