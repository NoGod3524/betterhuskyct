/**
 * Course materials — every course's files, videos, links and tools — kept in
 * this browser, so the app can stand in for HuskyCT's content pages.
 *
 * The files never touch a server. They arrive one of two ways, and both end in
 * the same store:
 *
 * - **Sent by the helper.** After "Collect course materials" on HuskyCT, the
 *   helper opens this app's Materials page and posts each file to it, tab to
 *   tab, with `postMessage`. The files are read on HuskyCT's side because only
 *   that page has HuskyCT's session; this app never talks to HuskyCT itself.
 * - **Imported from a folder** the helper saved them into, for a browser where
 *   the tabs cannot reach each other, or files saved before this existed.
 *
 * What the helper sends is untrusted input from another origin, so every
 * message is checked here — its origin, its shape, its sizes — before anything
 * is stored, and a message that does not fit is dropped whole.
 */

import { HUSKYCT_ORIGINS, isHuskyctId } from "./huskyct.ts";
import { isDateString, isRecord } from "./payload.ts";
import { createSerialQueue, type SerialQueue } from "./serial-queue.ts";

/** Bumped only if the messages change shape; both sides check it. */
export const MATERIALS_PROTOCOL = "betterhuskyct/materials@1";

/** The only pages allowed to send materials: HuskyCT's own. */
export { HUSKYCT_ORIGINS };

const MAX_COURSES = 60;
const MAX_ITEMS_PER_COURSE = 3000;
const MAX_TEXT = 400;
const MAX_PATH_DEPTH = 12;
const MAX_FILE_BYTES = 512 * 1024 * 1024;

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
  term?: string | null;
  updatedAt?: string;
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

export type MaterialFileDetails = Pick<StoredFile, "key" | "name" | "type" | "size">;

export function describeMaterialFile({ key, name, type, size }: StoredFile): MaterialFileDetails {
  return { key, name, type, size };
}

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

/** A file's key: HuskyCT's own file address, or one made up for a folder import. */
export function isMaterialKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 1000 &&
    (/^https:\/\/(lms|huskyct)\.uconn\.edu\/bbcswebdav\/[\w\-./%]+$/.test(value) || /^folder:[^\u0000]{1,900}$/.test(value))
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
      !url.username && !url.password &&
      url.pathname === TOOL_LAUNCH_PATH &&
      isHuskyctId(url.searchParams.get("course_id")) &&
      isHuskyctId(url.searchParams.get("content_id"))
    );
  } catch {
    return false;
  }
}

function list<T>(value: unknown, read: (item: unknown) => T | null, limit: number): T[] | null {
  if (!Array.isArray(value) || value.length > limit) return null;
  const items: T[] = [];
  for (const item of value) {
    const parsed = read(item);
    if (parsed === null) return null;
    items.push(parsed);
  }
  return items;
}

function readCourse(value: unknown, stored: boolean): MaterialsCourse | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, stored ? 400 : 100);
  const rawCode = value.code ?? null;
  const code = text(rawCode, stored ? 400 : 40);
  if (!id || (rawCode !== null && code === null)) return null;
  const limit = stored ? Number.POSITIVE_INFINITY : MAX_ITEMS_PER_COURSE;

  const files = list(value.files, (item) => {
    if (!isRecord(item)) return null;
    const title = text(item.title);
    const at = path(item.path);
    const key = item.key;
    const validKey = isMaterialKey(key) || (stored && typeof key === "string" && key.startsWith("folder:") && !key.includes("\u0000"));
    return validKey && title && at ? { key, path: at, title } : null;
  }, limit);
  const links = list(value.links, (item): MaterialLink | null => {
    if (!isRecord(item)) return null;
    const title = text(item.title);
    const at = path(item.path);
    const kind = item.kind === "video" ? "video" : item.kind === "link" ? "link" : null;
    return title && at && kind && isWebUrl(item.url) ? { path: at, title, url: item.url, kind } : null;
  }, limit);
  const tools = list(value.tools, (item) => {
    if (!isRecord(item)) return null;
    const title = text(item.title);
    const at = path(item.path);
    if (!title || !at) return null;
    return item.url !== undefined && isToolLaunchUrl(item.url) ? { path: at, title, url: item.url } : { path: at, title };
  }, limit);
  if (!files || !links || !tools) return null;
  const term = value.term === null ? null : text(value.term, 60) ?? undefined;
  const updatedAt = text(value.updatedAt, 40);
  return {
    id, code, files, links, tools,
    ...(stored && term !== undefined ? { term } : {}),
    ...(stored && isDateString(updatedAt) ? { updatedAt } : {}),
  };
}

function readIndex(value: unknown, stored: boolean): MaterialsIndex | null {
  if (!isRecord(value) || value.version !== 1) return null;
  if (!Array.isArray(value.courses) || (!stored && value.courses.length > MAX_COURSES)) return null;
  const courses: MaterialsCourse[] = [];
  for (const course of value.courses) {
    const parsed = readCourse(course, stored);
    if (parsed) courses.push(parsed);
    else if (!stored) return null;
  }
  const rawTerm = value.term ?? null;
  const term = text(rawTerm, 60);
  if (rawTerm !== null && term === null) return null;
  const updatedAt = text(value.updatedAt, 40);
  if (!isDateString(updatedAt)) return null;
  return { version: 1, term, updatedAt, courses };
}

export function parseMaterialsIndex(value: unknown): MaterialsIndex | null {
  return readIndex(value, false);
}

export function parseStoredMaterialsIndex(value: unknown): MaterialsIndex | null {
  return readIndex(value, true);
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
  fileDetails?(): Promise<MaterialFileDetails[]>;
  getFile(key: string): Promise<StoredFile | null>;
  putFile(file: StoredFile): Promise<void>;
  deleteFile(key: string): Promise<void>;
  getIndex(): Promise<MaterialsIndex | null>;
  putIndex(index: MaterialsIndex): Promise<void>;
  clear(): Promise<void>;
  close?(): void;
};

export function memoryMaterialsStore(): MaterialsStore {
  const files = new Map<string, StoredFile>();
  let index: MaterialsIndex | null = null;
  return {
    keys: async () => [...files.keys()],
    files: async () => [...files.values()],
    fileDetails: async () => [...files.values()].map(describeMaterialFile),
    getFile: async (key) => files.get(key) ?? null,
    putFile: async (file) => {
      files.set(file.key, file);
    },
    deleteFile: async (key) => {
      files.delete(key);
    },
    getIndex: async () => index,
    putIndex: async (next) => {
      index = next;
    },
    clear: async () => {
      files.clear();
      index = null;
    },
  };
}

/**
 * A newer walk's courses replace the same courses in the stored index; courses
 * it did not reach are kept. A walk stopped halfway, or a folder holding one
 * course, never empties the others.
 */
export function mergeMaterialsIndex(current: MaterialsIndex | null, incoming: MaterialsIndex): MaterialsIndex {
  if (!current) {
    return { ...incoming, courses: [...incoming.courses].sort(compareCourses) };
  }
  const courses = new Map(current.courses.map((course) => {
    const saved = withMaterialProvenance(course, current);
    return [materialsCourseKey(saved), saved];
  }));
  for (const course of incoming.courses) {
    const reading = withMaterialProvenance(course, incoming);
    const key = materialsCourseKey(reading);
    const previous = courses.get(key);
    if (previous?.updatedAt && Date.parse(reading.updatedAt) < Date.parse(previous.updatedAt)) continue;
    courses.set(key, { ...reading, code: reading.code ?? previous?.code ?? null, term: reading.term ?? previous?.term ?? null });
  }
  const newest = Date.parse(incoming.updatedAt) >= Date.parse(current.updatedAt);
  return {
    version: 1,
    term: newest ? incoming.term ?? current.term : current.term,
    updatedAt: newest ? incoming.updatedAt : current.updatedAt,
    courses: [...courses.values()].sort(compareCourses),
  };
}

function withMaterialProvenance(course: MaterialsCourse, index: MaterialsIndex): MaterialsCourse & { updatedAt: string } {
  return { ...course, term: course.term === undefined ? index.term : course.term, updatedAt: course.updatedAt ?? index.updatedAt };
}

export function materialsCourseKey(course: MaterialsCourse): string {
  return isHuskyctId(course.id) || !course.term ? course.id : `term:${JSON.stringify([course.id, course.term])}`;
}

function compareCourses(a: MaterialsCourse, b: MaterialsCourse): number {
  return (a.code ?? a.id).localeCompare(b.code ?? b.id) || materialsCourseKey(a).localeCompare(materialsCourseKey(b));
}

/** Stored files no course lists any more — removed by the instructor, or superseded. */
export async function pruneMaterials(store: MaterialsStore): Promise<number> {
  const index = await store.getIndex();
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
  phase: "idle" | "connected" | "receiving" | "done" | "failed";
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
  enqueue?: SerialQueue;
}) {
  const now = options.now ?? (() => new Date());
  const enqueue = options.enqueue ?? createSerialQueue();
  let transfers = new WeakMap<Source, { keys: Set<string>; stored: number; failed: number }>();
  let visibleSource: Source | null = null;
  let state: ReceiveState = { phase: "idle", expected: 0, stored: 0, failed: 0 };
  const update = (patch: Partial<ReceiveState>) => {
    state = { ...state, ...patch };
    options.onChange?.(state);
  };

  async function receive(event: MaterialsEvent): Promise<void> {
    if (!HUSKYCT_ORIGINS.has(event.origin) || !event.source) return;
    const source = event.source;
    const reply = (payload: Record<string, unknown>) => {
      try {
        source.postMessage({ protocol: MATERIALS_PROTOCOL, ...payload }, event.origin);
      } catch {
        // The helper may close before storage is ready.
      }
    };

    const message = parseMaterialsMessage(event.data);
    const invalidIndex = !message && isRecord(event.data) && event.data.protocol === MATERIALS_PROTOCOL && event.data.kind === "index";
    if (!message && !invalidIndex) return;
    await enqueue(async () => {
      if (!message) {
        transfers.delete(source);
        visibleSource = source;
        update({ phase: "failed" });
        return;
      }

      const transfer = transfers.get(source);
      try {
        switch (message.kind) {
          case "hello":
            reply({ kind: "ready", have: await options.store.keys() });
            if (state.phase !== "connected" && state.phase !== "receiving") {
              visibleSource = source;
              update({ phase: "connected", expected: 0, stored: 0, failed: 0 });
            }
            return;
          case "index": {
            transfers.delete(source);
            visibleSource = source;
            const merged = mergeMaterialsIndex(await options.store.getIndex(), message.index);
            await options.store.putIndex(merged);
            const savedKeys = new Set(merged.courses.flatMap((course) => course.files.map((file) => file.key)));
            const keys = new Set(message.index.courses.flatMap((course) => course.files.map((file) => file.key)).filter((key) => savedKeys.has(key)));
            transfers.set(source, { keys, stored: 0, failed: 0 });
            update({ phase: "receiving", expected: message.sending, stored: 0, failed: 0 });
            return;
          }
          case "file":
            if (!transfer?.keys.has(message.key)) {
              reply({ kind: "stored", key: message.key, ok: false });
              if (transfer) transfer.failed++;
              if (source === visibleSource && transfer) update({ failed: transfer.failed });
              return;
            }
            await options.store.putFile({
              key: message.key, name: message.name, type: message.type,
              size: message.blob.size, blob: message.blob, savedAt: now().toISOString(),
            });
            reply({ kind: "stored", key: message.key, ok: true });
            transfer.stored++;
            if (source === visibleSource) update({ stored: transfer.stored });
            return;
          case "done":
            if (!transfer) return;
            if (message.complete) {
              transfers.delete(source);
              if (transfer.failed === 0) await pruneMaterials(options.store);
            }
            if (source === visibleSource) update({ phase: "done" });
            return;
        }
      } catch {
        if (message.kind === "file") {
          reply({ kind: "stored", key: message.key, ok: false });
          if (transfer) transfer.failed++;
          if (source === visibleSource && transfer) update({ failed: transfer.failed });
        } else if (source === visibleSource || !visibleSource) {
          update({ phase: "failed" });
        }
      }
    });
  }

  return Object.assign(receive, {
    reset() {
      transfers = new WeakMap();
      visibleSource = null;
      update({ phase: "idle", expected: 0, stored: 0, failed: 0 });
    },
  });
}

// --- importing a folder -----------------------------------------------------------------

/** The parts of the File System Access API this uses; declared here so tests can fake them. */
export type DirectoryHandle = {
  kind: "directory";
  name: string;
  entries(): AsyncIterable<[string, DirectoryHandle | FileHandle]>;
};
export type FileHandle = { kind: "file"; name: string; getFile(): Promise<File | Blob> };

const LINKS_PAGES = /^(links and videos|链接与视频)\.html$/i;
const TERM_FOLDER = /^HuskyCT( (Spring|Summer|Fall) \d{4})?$/;

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  txt: "text/plain",
  zip: "application/zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

export function typeForName(name: string): string {
  const extension = /\.([A-Za-z0-9]{1,5})$/.exec(name)?.[1]?.toLowerCase() ?? "";
  return TYPES[extension] ?? "application/octet-stream";
}

const INLINE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "text/plain"]);

export function materialPreviewType(name: string): string | null {
  const type = typeForName(name);
  return INLINE_TYPES.has(type) ? type : null;
}

export function isSyllabus(title: string, path: readonly string[] = []): boolean {
  return [...path, title].some((name) => /\b(?:syllab(?:us|i)|course outline)\b|课程大纲|課程大綱|教学大纲|教學大綱/i.test(name.replace(/[_-]/g, " ")));
}

/**
 * The folder the helper saved into, read back: `HuskyCT <term>/<course>/<the
 * course's own folders>/<file>`. The student may pick the term folder, or the
 * folder above it; both are found. Files are stored under a `folder:` key made
 * of their place in it, so importing the same folder twice updates rather than
 * duplicates.
 */
export async function importMaterialsFolder(
  root: DirectoryHandle,
  store: MaterialsStore,
  options: { now?: () => Date; onProgress?: (count: number) => void; parseLinks?: (html: string) => LinksByCourse } = {},
): Promise<{ files: number; courses: number }> {
  const now = options.now ?? (() => new Date());
  const terms: DirectoryHandle[] = [];
  if (TERM_FOLDER.test(root.name) && root.name !== "HuskyCT") terms.push(root);
  else {
    for await (const [, entry] of root.entries()) {
      if (entry.kind === "directory" && TERM_FOLDER.test(entry.name) && entry.name !== "HuskyCT") terms.push(entry);
    }
    if (terms.length === 0) terms.push(root);
  }

  let imported = 0;
  const courses: MaterialsCourse[] = [];
  let termLabel: string | null = null;
  for (const term of terms) {
    const courseTerm = /^HuskyCT (.+)$/.exec(term.name)?.[1] ?? null;
    termLabel = courseTerm ?? termLabel;
    let links: LinksByCourse = {};
    for await (const [name, entry] of term.entries()) {
      if (entry.kind === "file" && LINKS_PAGES.test(name) && options.parseLinks) {
        links = options.parseLinks(await (await entry.getFile()).text());
      }
    }
    for await (const [courseName, entry] of term.entries()) {
      if (entry.kind !== "directory") continue;
      const course: MaterialsCourse = { id: courseName, code: courseName, files: [], links: [], tools: [], term: courseTerm };
      for await (const found of walkFiles(entry, [])) {
        const key = "folder:" + [term.name, courseName, ...found.path, found.name].join("/");
        const file = await found.handle.getFile();
        await store.putFile({
          key,
          name: found.name,
          type: file.type || typeForName(found.name),
          size: file.size,
          blob: file,
          savedAt: now().toISOString(),
        });
        course.files.push({ key, path: found.path, title: found.name });
        imported++;
        options.onProgress?.(imported);
      }
      const extra = links[courseName.toUpperCase()];
      if (extra) {
        course.id = extra.id ?? course.id;
        course.links = extra.links;
        course.tools = extra.tools;
      }
      if (course.files.length || course.links.length || course.tools.length) courses.push(course);
    }
  }

  await store.putIndex(
    mergeMaterialsIndex(await store.getIndex(), { version: 1, term: termLabel, updatedAt: now().toISOString(), courses }),
  );
  return { files: imported, courses: courses.length };
}

async function* walkFiles(
  dir: DirectoryHandle,
  at: string[],
): AsyncGenerator<{ path: string[]; name: string; handle: FileHandle }> {
  for await (const [name, entry] of dir.entries()) {
    if (name.startsWith(".")) continue;
    if (entry.kind === "directory") {
      if (at.length < MAX_PATH_DEPTH) yield* walkFiles(entry, [...at, name]);
    } else {
      yield { path: at, name, handle: entry };
    }
  }
}

export type LinksByCourse = Record<string, { id: string | null; links: MaterialLink[]; tools: MaterialTool[] }>;

/**
 * The helper's "links and videos" page, read back. The helper marks each item
 * with `data-` attributes for exactly this; a page without them (saved before
 * they existed) gives nothing rather than a guess from its headings.
 */
export function parseLinksPage(html: string, parse: (html: string) => Document): LinksByCourse {
  const doc = parse(html);
  const byCourse: LinksByCourse = {};
  for (const item of doc.querySelectorAll("[data-course][data-kind]")) {
    const code = item.getAttribute("data-course")?.toUpperCase();
    const kind = item.getAttribute("data-kind");
    const anchor = item.querySelector("a[href]");
    const title = anchor?.textContent?.trim() ?? "";
    const url = anchor?.getAttribute("href") ?? "";
    if (!code || !title) continue;
    let at: string[] = [];
    try {
      const parsed: unknown = JSON.parse(item.getAttribute("data-path") || "[]");
      at = path(parsed) ?? [];
    } catch {
      at = [];
    }
    const entry = (byCourse[code] ??= { id: item.getAttribute("data-course-id"), links: [], tools: [] });
    if (kind === "tool") entry.tools.push(isToolLaunchUrl(url) ? { path: at, title, url } : { path: at, title });
    else if ((kind === "video" || kind === "link") && isWebUrl(url)) entry.links.push({ path: at, title, url, kind });
  }
  return byCourse;
}

// --- showing ------------------------------------------------------------------------------

/** A course's files grouped by the folder they sit in, in the course's own order. */
export function groupByFolder<T extends { path: string[] }>(items: T[]): Array<{ folder: string[]; items: T[] }> {
  const groups = new Map<string, { folder: string[]; items: T[] }>();
  for (const item of items) {
    const key = item.path.join("\u0000");
    if (!groups.has(key)) groups.set(key, { folder: item.path, items: [] });
    groups.get(key)!.items.push(item);
  }
  return [...groups.values()];
}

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
export function huskyctCourseUrl(course: MaterialsCourse): string | null {
  return isHuskyctId(course.id) ? `https://lms.uconn.edu/ultra/courses/${course.id}/outline` : null;
}
