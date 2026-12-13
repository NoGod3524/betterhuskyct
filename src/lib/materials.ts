/**
 * Course materials — every course's files, videos, links and tools — kept in
 * this browser, so the app can stand in for HuskyCT's content pages.
 *
 * The files never touch a server. They arrive one of two ways, and both end in
 * the same store:
 *
 * - **Sent by the helper.** On a sync, the helper posts each file to this app, tab to
 *   tab, with `postMessage`. The files are read on HuskyCT's side because only
 *   that page has HuskyCT's session; this app never talks to HuskyCT itself.
 * - **Imported from a folder** the helper saved them into, for a browser where
 *   the tabs cannot reach each other, or files saved before this existed.
 *
 * What the helper sends is untrusted input from another origin, so every
 * message is checked here — its origin, its shape, its sizes — before anything
 * is stored, and a message that does not fit is dropped whole.
 */

import { isRecord } from "./is-record.ts";
import type { ChangesStore } from "./changes.ts";
import type { ReadReport } from "./sync-status.ts";

/**
 * The types a stored file may be opened as in a tab of this app. A blob address belongs to the app's
 * own origin, so a page opened from one can read everything the app stores: a course file that is
 * HTML or SVG, or whose type is blank or a guess, is downloaded instead, never opened.
 */
const VIEWABLE_TYPES: ReadonlySet<string> = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
  "text/plain",
  "audio/mpeg",
  "audio/mp4",
  "video/mp4",
  "video/webm",
]);

export function canViewInTab(type: string): boolean {
  return VIEWABLE_TYPES.has(type.split(";")[0].trim().toLowerCase());
}

/** Bumped only if the messages change shape; both sides check it. */
export const MATERIALS_PROTOCOL = "betterhuskyct/materials@1";

/** The only pages allowed to send materials: HuskyCT's own. */
export const HUSKYCT_ORIGINS: ReadonlySet<string> = new Set(["https://lms.uconn.edu", "https://huskyct.uconn.edu"]);

const MAX_COURSES = 60;
const MAX_ITEMS_PER_COURSE = 3000;
const MAX_TEXT = 400;
const MAX_PATH_DEPTH = 12;
export const MAX_FILE_BYTES = 512 * 1024 * 1024;

export type MaterialFileRef = {
  /** HuskyCT's address for the file (or `folder:` + its path, when imported). */
  key: string;
  path: string[];
  title: string;
};

export type MaterialLink = { path: string[]; title: string; url: string; kind: "video" | "link" };

/**
 * Something that only opens from HuskyCT: an LTI tool, a publisher's homework.
 * `url` is HuskyCT's launch address for it, when the helper could read one;
 * without it the tool links to its course's content page.
 */
export type MaterialTool = { path: string[]; title: string; url?: string };

export type MaterialsCourse = {
  /** HuskyCT's course id when known, so a tool can link back to its course. */
  id: string;
  code: string | null;
  files: MaterialFileRef[];
  links: MaterialLink[];
  tools: MaterialTool[];
};

export type MaterialsIndex = {
  version: 1;
  term: string | null;
  updatedAt: string;
  courses: MaterialsCourse[];
};

export type StoredFile = {
  key: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  savedAt: string;
};

export type IncomingMessage =
  | { kind: "hello" }
  | { kind: "index"; index: MaterialsIndex; sending: number }
  | { kind: "file"; key: string; name: string; type: string; blob: Blob }
  | { kind: "done"; complete: boolean };

// --- checking what arrives -------------------------------------------------------

function text(value: unknown, limit = MAX_TEXT): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= limit ? value : null;
}

function path(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_PATH_DEPTH) return null;
  const parts = value.map((part) => text(part));
  return parts.every((part): part is string => part !== null) ? parts : null;
}

/**
 * A file's key: HuskyCT's own file address, or one made up for a folder import.
 *
 * Some files' addresses end in a short query (`?xythos-download=true`, measured on 2026-10-08 on
 * a course's zip), which this used to refuse: the file was dropped from the index, and a message
 * carrying it was ignored without a word, so the helper waited out its timeout for an answer
 * that never came. A query of plain name=value pairs is part of the address.
 */
export function isMaterialKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 1000 &&
    (/^https:\/\/(lms|huskyct)\.uconn\.edu\/bbcswebdav\/[\w\-./%]+(\?[\w\-.=&%]{1,120})?$/.test(value) || /^folder:[^\u0000]{1,900}$/.test(value))
  );
}

function isWebUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const TOOL_LAUNCH_PATH = "/webapps/blackboard/execute/blti/launchLink";

/**
 * Blackboard's launch address for an LTI tool on HuskyCT — the one address a
 * tool may carry, so a tool never becomes a link to somewhere else.
 */
export function isToolLaunchUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const url = new URL(value);
    return (
      HUSKYCT_ORIGINS.has(url.origin) &&
      url.pathname === TOOL_LAUNCH_PATH &&
      /^_\d+_\d+$/.test(url.searchParams.get("course_id") ?? "") &&
      /^_\d+_\d+$/.test(url.searchParams.get("content_id") ?? "")
    );
  } catch {
    return false;
  }
}

function list<T>(value: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > MAX_ITEMS_PER_COURSE) return null;
  const items: T[] = [];
  for (const item of value) {
    const parsed = read(item);
    if (parsed === null) return null;
    items.push(parsed);
  }
  return items;
}

function readCourse(value: unknown): MaterialsCourse | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 100);
  const code = value.code === null ? null : text(value.code, 40);
  if (!id || (value.code !== null && code === null)) return null;

  const files = list(value.files, (item) => {
    if (!isRecord(item)) return null;
    const title = text(item.title);
    const at = path(item.path);
    return isMaterialKey(item.key) && title && at ? { key: item.key, path: at, title } : null;
  });
  const links = list(value.links, (item): MaterialLink | null => {
    if (!isRecord(item)) return null;
    const title = text(item.title);
    const at = path(item.path);
    const kind = item.kind === "video" ? "video" : item.kind === "link" ? "link" : null;
    return title && at && kind && isWebUrl(item.url) ? { path: at, title, url: item.url, kind } : null;
  });
  const tools = list(value.tools, (item) => {
    if (!isRecord(item)) return null;
    const title = text(item.title);
    const at = path(item.path);
    if (!title || !at) return null;
    return item.url !== undefined && isToolLaunchUrl(item.url) ? { path: at, title, url: item.url } : { path: at, title };
  });
  if (!files || !links || !tools) return null;
  return { id, code, files, links, tools };
}

export function parseMaterialsIndex(value: unknown): MaterialsIndex | null {
  if (!isRecord(value) || value.version !== 1) return null;
  if (!Array.isArray(value.courses) || value.courses.length > MAX_COURSES) return null;
  const courses: MaterialsCourse[] = [];
  for (const course of value.courses) {
    const parsed = readCourse(course);
    if (!parsed) return null;
    courses.push(parsed);
  }
  const term = value.term === null ? null : text(value.term, 60);
  if (value.term !== null && term === null) return null;
  const updatedAt = text(value.updatedAt, 40);
  if (!updatedAt || Number.isNaN(Date.parse(updatedAt))) return null;
  return { version: 1, term, updatedAt, courses };
}

/**
 * A message from the helper, or null. Strict: a message that is not exactly
 * one of the four kinds, carrying exactly the right fields, is ignored.
 */
export function parseMaterialsMessage(data: unknown): IncomingMessage | null {
  if (!isRecord(data) || data.protocol !== MATERIALS_PROTOCOL) return null;
  switch (data.kind) {
    case "hello":
      return { kind: "hello" };
    case "index": {
      const index = parseMaterialsIndex(data.index);
      const sending = typeof data.sending === "number" && Number.isInteger(data.sending) && data.sending >= 0 ? data.sending : null;
      return index && sending !== null ? { kind: "index", index, sending } : null;
    }
    case "file": {
      const name = text(data.name, 255);
      const type = typeof data.type === "string" && data.type.length <= 200 ? data.type : null;
      const blob = data.blob;
      if (!isMaterialKey(data.key) || !name || type === null) return null;
      if (typeof Blob === "undefined" || !(blob instanceof Blob) || blob.size > MAX_FILE_BYTES) return null;
      return { kind: "file", key: data.key, name, type, blob };
    }
    case "done":
      return typeof data.complete === "boolean" ? { kind: "done", complete: data.complete } : null;
    default:
      return null;
  }
}

// --- the store ---------------------------------------------------------------------

/** Where files and the index live. IndexedDB in the page; memory in tests. */
export type MaterialsStore = {
  keys(): Promise<string[]>;
  files(): Promise<StoredFile[]>;
  getFile(key: string): Promise<StoredFile | null>;
  putFile(file: StoredFile, requireListed?: boolean): Promise<void>;
  deleteFile(key: string): Promise<void>;
  /** Remove unlisted blobs against a single consistent directory snapshot. */
  prune?(): Promise<number>;
  getIndex(): Promise<MaterialsIndex | null>;
  putIndex(index: MaterialsIndex): Promise<void>;
  /** Merge against the current index inside its IndexedDB transaction. */
  mergeIndex?(index: MaterialsIndex, replace?: boolean, deliveryId?: string): Promise<void>;
  /** Retry file notices committed with the index but not yet delivered to the change log. */
  flushChanges?(): Promise<void>;
  receiveBackground?(index: MaterialsIndex, history: ChangesStore, report?: ReadReport, syllabi?: StoredFile[]): Promise<void>;
  clear(): Promise<void>;
};

/**
 * A newer walk's courses replace the same courses in the stored index; courses
 * it did not reach are kept. A walk stopped halfway, or a folder holding one
 * course, never empties the others. Until a delivery is complete, `replace: false`
 * also keeps entries missing from the incoming courses.
 */
export function mergeMaterialsIndex(current: MaterialsIndex | null, incoming: MaterialsIndex, replace = true): MaterialsIndex {
  const incomingKeys = new Set(incoming.courses.map(materialsCourseKey));
  const kept = (current?.courses ?? []).filter((course) => !incomingKeys.has(materialsCourseKey(course)));
  const courses = incoming.courses.map((course) => {
    const previous = current?.courses.find((saved) => materialsCourseKey(saved) === materialsCourseKey(course));
    if (replace || !previous) return course;
    return {
      ...course,
      files: keepMissing(previous.files, course.files, (file) => file.key),
      links: keepMissing(previous.links, course.links, (link) => JSON.stringify([link.path, link.url, link.kind])),
      tools: keepMissing(previous.tools, course.tools, (tool) => JSON.stringify([tool.path, tool.title, tool.url])),
    };
  });
  return {
    version: 1,
    term: incoming.term ?? current?.term ?? null,
    updatedAt: incoming.updatedAt,
    courses: [...courses, ...kept].sort((a, b) => (a.code ?? a.id).localeCompare(b.code ?? b.id)),
  };
}

function keepMissing<T>(previous: T[], incoming: T[], key: (item: T) => string): T[] {
  const received = new Set(incoming.map(key));
  return [...incoming, ...previous.filter((item) => !received.has(key(item)))];
}

/**
 * A course is the same course by HuskyCT's id when it has one, so a lecture and a lab that share a
 * code stay two courses. Without a real id (a folder import names the course by its code), the code.
 */
export function materialsCourseKey(course: MaterialsCourse): string {
  if (/^_\d+_\d+$/.test(course.id)) return "id:" + course.id;
  return course.code ? "code:" + course.code.toUpperCase() : "id:" + course.id;
}

/** Stored files no course lists any more — removed by the instructor, or superseded. */
export async function pruneMaterials(store: MaterialsStore): Promise<number> {
  if (store.prune) return store.prune();
  const index = await store.getIndex();
  if (!index) return 0;
  const wanted = new Set((index?.courses ?? []).flatMap((course) => course.files.map((file) => file.key)));
  let removed = 0;
  for (const key of await store.keys()) {
    if (!wanted.has(key)) {
      await store.deleteFile(key);
      removed++;
    }
  }
  return removed;
}

// --- receiving from the helper ------------------------------------------------------

export type ReceiveState = {
  phase: "idle" | "connected" | "receiving" | "done";
  expected: number;
  stored: number;
  failed: number;
};

type Source = { postMessage(message: unknown, targetOrigin: string): void };
export type MaterialsEvent = { origin: string; data: unknown; source: Source | null };

/**
 * Answers the helper, one message at a time. Only HuskyCT's origins are heard,
 * and every reply goes back to the exact origin that asked.
 *
 * `hello` is answered with the keys already stored, so the helper sends only
 * what is new; each file is acknowledged once it is stored, so the helper
 * sends the next only then and neither tab holds a term's files in memory.
 */
export function createMaterialsReceiver(options: {
  store: MaterialsStore;
  now?: () => Date;
  onChange?: (state: ReceiveState) => void;
  /** How long one message may take before the ones behind it are let through. */
  messageTimeoutMs?: number;
}) {
  const now = options.now ?? (() => new Date());
  let state: ReceiveState = { phase: "idle", expected: 0, stored: 0, failed: 0 };
  type Delivery = { id: string; index: MaterialsIndex; revision: number; expected: number; stored: number; failed: number };
  const deliveries = new WeakMap<Source, Delivery>();
  const courseRevisions = new Map<string, number>();
  let revision = 0;
  let queue = Promise.resolve();
  const update = (patch: Partial<ReceiveState>) => {
    state = { ...state, ...patch };
    options.onChange?.(state);
  };

  async function receive(event: MaterialsEvent): Promise<void> {
    if (!HUSKYCT_ORIGINS.has(event.origin) || !event.source) return;
    const message = parseMaterialsMessage(event.data);
    const source = event.source;
    const delivery = deliveries.get(source);
    const count = (field: "stored" | "failed") => {
      if (delivery) delivery[field]++;
      update(delivery
        ? { expected: delivery.expected, stored: delivery.stored, failed: delivery.failed }
        : { [field]: state[field] + 1 });
    };
    const reply = (payload: Record<string, unknown>) =>
      source.postMessage({ protocol: MATERIALS_PROTOCOL, ...payload }, event.origin);
    if (!message) {
      // A file the app will not take is refused out loud: the helper waits for each file's answer,
      // and silence made it wait out its whole timeout.
      const data = event.data as { protocol?: unknown; kind?: unknown; key?: unknown } | null;
      if (data && data.protocol === MATERIALS_PROTOCOL && data.kind === "file" && typeof data.key === "string" && data.key.length <= 1000) {
        reply({ kind: "stored", key: data.key, ok: false });
        count("failed");
      }
      return;
    }

    switch (message.kind) {
      case "hello":
        reply({ kind: "ready", have: await options.store.keys() });
        if (state.phase === "idle" || state.phase === "done") update({ phase: "connected", expected: 0, stored: 0, failed: 0 });
        return;
      case "index": {
        // A tab can close before `done`. Keep old entries visible until the whole delivery succeeds.
        deliveries.delete(source);
        const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
        if (options.store.mergeIndex) await options.store.mergeIndex(message.index, false, id);
        else await options.store.putIndex(mergeMaterialsIndex(await options.store.getIndex(), message.index, false));
        const next = { id, index: message.index, revision: ++revision, expected: message.sending, stored: 0, failed: 0 };
        deliveries.set(source, next);
        for (const course of message.index.courses) courseRevisions.set(materialsCourseKey(course), next.revision);
        update({ phase: "receiving", expected: message.sending, stored: 0, failed: 0 });
        return;
      }
      case "file":
        try {
          await options.store.putFile({
            key: message.key,
            name: message.name,
            type: message.type,
            size: message.blob.size,
            blob: message.blob,
            savedAt: now().toISOString(),
          });
          reply({ kind: "stored", key: message.key, ok: true });
          count("stored");
        } catch {
          reply({ kind: "stored", key: message.key, ok: false });
          count("failed");
        }
        return;
      case "done":
        if (!delivery) return;
        if (message.complete && delivery.failed === 0 && delivery.stored === delivery.expected) {
          // Another helper may have sent a newer partial index for the same course in the meantime.
          const courses = delivery.index.courses.filter((course) => courseRevisions.get(materialsCourseKey(course)) === delivery.revision);
          const have = new Set(await options.store.keys());
          if (courses.length && courses.every((course) => course.files.every((file) => have.has(file.key)))) {
            if (options.store.mergeIndex) await options.store.mergeIndex({ ...delivery.index, courses }, true, delivery.id);
            else await options.store.putIndex(mergeMaterialsIndex(await options.store.getIndex(), { ...delivery.index, courses }));
            await pruneMaterials(options.store);
          }
        }
        deliveries.delete(source);
        update({ phase: "done" });
        return;
    }
  }

  const limit = options.messageTimeoutMs ?? 60_000;
  /** One message that never finishes (a store call that hangs) must not hold up every later one. */
  const within = (work: Promise<void>): Promise<void> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("a materials message took too long")), limit);
    });
    return Promise.race([work, late]).finally(() => clearTimeout(timer));
  };

  return (event: MaterialsEvent): Promise<void> => {
    // Message events do not await their listeners; index/done can arrive back to back with no files.
    queue = queue.then(() => within(receive(event))).catch(() => {
      if (event.source) deliveries.delete(event.source);
      update({ phase: "done", failed: state.failed + 1 });
    });
    return queue;
  };
}

// --- showing ------------------------------------------------------------------------------

export type FolderNode<T> = {
  name: string;
  path: string[];
  /** The files directly in this folder. */
  items: T[];
  children: FolderNode<T>[];
  /** Every file in this folder and the folders under it. */
  total: number;
};

/**
 * A course's files as a folder tree, in the course's own order. A flat list
 * repeats every parent — "Weekly Lectures, Problem-Solving Tips and HW Links /
 * Week 1 - Section 4.1" — on every line; a tree names each folder once.
 */
export function folderTree<T extends { path: string[] }>(items: T[]): FolderNode<T> {
  const root: FolderNode<T> = { name: "", path: [], items: [], children: [], total: 0 };
  for (const item of items) {
    let node = root;
    node.total++;
    item.path.forEach((name, depth) => {
      let child = node.children.find((candidate) => candidate.name === name);
      if (!child) {
        child = { name, path: item.path.slice(0, depth + 1), items: [], children: [], total: 0 };
        node.children.push(child);
      }
      child.total++;
      node = child;
    });
    node.items.push(item);
  }
  return root;
}

/** Every folder under a node, the node's own children first. */
export function foldersIn<T>(node: FolderNode<T>): FolderNode<T>[] {
  return node.children.flatMap((child) => [child, ...foldersIn(child)]);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/** HuskyCT's page for a course, when its id is HuskyCT's. */
export function huskyctCourseUrl(course: Pick<MaterialsCourse, "id">): string | null {
  return typeof course.id === "string" && /^_\d+_\d+$/.test(course.id) ? `https://lms.uconn.edu/ultra/courses/${course.id}/outline` : null;
}
