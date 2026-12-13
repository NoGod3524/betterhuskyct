import { CHANGES_KEY, createChangeId, markChangesRead, parseChanges, saveChanges, type ChangeEntry } from "./changes.ts";
import { isRecord } from "./is-record.ts";
import { materialsCourseKey, type MaterialsCourse } from "./materials.ts";
import { writeStorageBatch } from "./storage-batch.ts";

export const SEEN_ANNOUNCEMENTS_KEY = "huskypilot.seen.announcements.v1";
export const SEEN_FILES_KEY = "huskypilot.seen.files.v1";
export const SEEN_CHANGED = "huskypilot:seen-changed";

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Keep the old visit time as a fixed baseline. A partial visit only adds individual IDs. */
function announcementReads(raw: string | null) {
  if (raw && !raw.startsWith("{") && Number.isFinite(Date.parse(raw))) return { since: raw, ids: [] as string[] };
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (isRecord(value) && typeof value.since === "string" && strings(value.ids)) {
      return { since: value.since, ids: value.ids };
    }
  } catch { /* No usable history. */ }
  return { since: "", ids: [] as string[] };
}

function announcementRef(entry: ChangeEntry) {
  if ((entry.kind === "announcement-new" || entry.kind === "announcement-edited") && entry.ref?.page === "/announcements") {
    return entry.ref.id;
  }
}

/** The latest revision can be new even if the announcement's first arrival predates the visit. */
export function unseenAnnouncements(
  list: readonly { id: string; announced: string }[], raw: string | null, entries: readonly ChangeEntry[] = [],
): Set<string> {
  const reads = announcementReads(raw);
  const since = Date.parse(reads.since);
  const known = new Set(reads.ids);
  const latest = new Map<string, ChangeEntry>();
  for (const entry of entries) {
    const id = announcementRef(entry);
    if (id && !latest.has(id)) latest.set(id, entry); // parseChanges returns newest first.
  }
  const out = new Set<string>();
  for (const item of list) {
    const change = latest.get(item.id);
    if (change?.read) continue;
    const recent = change && (Number.isNaN(since) || Date.parse(change.at) > since);
    if (change?.kind === "announcement-edited") {
      if (recent) out.add(item.id);
    } else if (!known.has(item.id) && (recent || Date.parse(item.announced) > since)) out.add(item.id);
  }
  return out;
}

/** A file can be listed in more than one course. Use the same identity as both change producers. */
export function fileReadId(course: MaterialsCourse, key: string) {
  return createChangeId("file-new", materialsCourseKey(course), key);
}

/** Old arrays compared against every file. With no old baseline, only actual file notices are new. */
function fileReads(raw: string | null) {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (strings(value)) return { keys: value, baseline: true };
    if (isRecord(value) && strings(value.keys)) return { keys: value.keys, baseline: false };
  } catch { /* No usable history. */ }
  return null;
}

/** Backups can mix legacy visit times and arrays with per-item reads. Keep the local baseline. */
export function mergeSeenAnnouncements(current: string, incoming: string): string {
  const local = announcementReads(current);
  const other = announcementReads(incoming);
  if (!other.ids.length) return current;
  return JSON.stringify({ since: local.since || other.since, ids: [...new Set([...local.ids, ...other.ids])] });
}

export function mergeSeenFiles(current: string, incoming: string): string {
  const local = fileReads(current);
  const other = fileReads(incoming);
  if (!local || !other) return local ? current : incoming;
  const keys = [...new Set([...local.keys, ...other.keys])];
  return JSON.stringify(local.baseline ? keys : { keys });
}

export function parseSeenFiles(raw: string | null): string[] | null {
  return fileReads(raw)?.keys ?? null;
}

export function unseenFiles(keys: readonly string[], seen: readonly string[] | null): Set<string> {
  if (!seen) return new Set();
  const known = new Set(seen);
  return new Set(keys.filter((key) => !known.has(key)));
}

function fileRef(entry: ChangeEntry) {
  if (entry.kind === "file-new" && entry.ref?.page === "/materials" && entry.ref.id) {
    return entry.id.startsWith("file-new:") ? entry.id : entry.ref.id;
  }
}

export function fileReadState(raw: string | null, entries: readonly ChangeEntry[]) {
  const reads = fileReads(raw);
  const known = new Set(reads?.keys);
  const changes = new Map<string, ChangeEntry>();
  for (const entry of entries) {
    const id = fileRef(entry);
    if (id) changes.set(id, entry);
  }
  return (course: MaterialsCourse, key: string) => {
    const id = fileReadId(course, key);
    const change = changes.get(id) ?? changes.get(key);
    const fresh = !known.has(key) && !known.has(id) && (change ? !change.read : !!reads?.baseline);
    return { id, fresh, changeId: change?.id };
  };
}

export type ReadSelection = {
  ids: readonly string[];
  announcements?: readonly string[];
  files?: readonly string[];
};

/** Capture the exact change IDs at display time so a later delivery cannot be read on exit. */
export function announcementSelection(shown: readonly { id: string }[], entries: readonly ChangeEntry[]): ReadSelection {
  const announcements = new Set(shown.map((item) => item.id));
  const ids = entries.filter((row) => {
    const ref = announcementRef(row);
    return ref && announcements.has(ref);
  }).map((row) => row.id);
  return { ids, announcements: [...announcements] };
}

/** Re-read under the Changes lock. A quota failure must leave both sets of badges unchanged. */
export function saveReadSelection(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, selection: ReadSelection) {
  const current = parseChanges(storage.getItem(CHANGES_KEY));
  const selected = new Set(selection.ids);
  const announcements = new Set(selection.announcements);
  const files = new Set(selection.files);
  for (const entry of current.entries) {
    if (!selected.has(entry.id)) continue;
    const announcement = announcementRef(entry);
    const file = fileRef(entry);
    if (announcement) announcements.add(announcement);
    if (file) files.add(file);
  }
  writeStorageBatch(storage, (staged) => {
    if (current.entries.some((row) => !row.read && selected.has(row.id))) {
      saveChanges(staged, markChangesRead(current, selection.ids));
    }
    if (announcements.size) {
      const { since, ids } = announcementReads(storage.getItem(SEEN_ANNOUNCEMENTS_KEY));
      staged.setItem(SEEN_ANNOUNCEMENTS_KEY, JSON.stringify({
        since: since || new Date().toISOString(), ids: [...new Set([...ids, ...announcements])],
      }));
    }
    if (files.size) {
      const reads = fileReads(storage.getItem(SEEN_FILES_KEY));
      const keys = [...new Set([...(reads?.keys ?? []), ...files])];
      staged.setItem(SEEN_FILES_KEY, JSON.stringify(reads?.baseline ? keys : { keys }));
    }
  });
}

function write(storage: Pick<Storage, "setItem">, key: string, value: string) {
  try {
    storage.setItem(key, value);
  } catch {
    // Blocked or full storage: nothing is marked, which is no worse than before.
  }
}

/** Sets where "new" starts, unless it is already set: the first time the app runs there is no past. */
export function ensureAnnouncementsBaseline(storage: Pick<Storage, "getItem" | "setItem">, now: Date): void {
  try {
    if (storage.getItem(SEEN_ANNOUNCEMENTS_KEY)) return;
  } catch {
    return;
  }
  write(storage, SEEN_ANNOUNCEMENTS_KEY, now.toISOString());
}

export function markAnnouncementsSeen(storage: Pick<Storage, "setItem">, now: Date): void {
  write(storage, SEEN_ANNOUNCEMENTS_KEY, now.toISOString());
}

export function markFilesSeen(storage: Pick<Storage, "setItem">, keys: readonly string[]): void {
  write(storage, SEEN_FILES_KEY, JSON.stringify(keys));
}
