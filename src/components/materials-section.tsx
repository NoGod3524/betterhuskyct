"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  FolderInput,
  Folder,
  PlayCircle,
  Trash2,
  Wrench,
} from "lucide-react";

import { useCalendar } from "@/components/calendar-provider";
import { useCourseLanding } from "@/components/course-landing";
import { ListSkeleton } from "@/components/list-skeleton";
import { t } from "@/lib/i18n";
import {
  createMaterialsReceiver,
  describeMaterialFile,
  folderTree,
  foldersIn,
  formatBytes,
  huskyctCourseUrl,
  importMaterialsFolder,
  isSyllabus,
  materialPreviewType,
  materialsCourseKey,
  parseLinksPage,
  type DirectoryHandle,
  type FolderNode,
  type MaterialFileDetails,
  type MaterialFileRef,
  type MaterialsIndex,
  type MaterialsStore,
  type ReceiveState,
} from "@/lib/materials";
import { openMaterialsStore } from "@/lib/materials-store";
import { createSerialQueue } from "@/lib/serial-queue";

type Picker = (options?: { id?: string; mode?: "read" | "readwrite" }) => Promise<DirectoryHandle>;

/**
 * Which courses and folders the reader left open, kept between visits. A
 * term's materials are hundreds of files; everything starts closed, and what
 * was opened stays open. Per viewer and best-effort: if storage is blocked, the
 * page simply starts closed each time.
 */
const OPEN_KEY = "huskypilot.materials.open.v1";

function readOpen(): Set<string> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(OPEN_KEY) || "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

function writeOpen(open: Set<string>) {
  try {
    window.localStorage.setItem(OPEN_KEY, JSON.stringify([...open]));
  } catch {
    /* the page works the same, it just forgets */
  }
}

const courseKeyOf = (courseId: string) => `c:${courseId}`;
const groupKeyOf = (courseId: string, name: string) => `g:${courseId}:${name}`;

/**
 * The Materials page: every course's files, videos, links and tools, kept in
 * this browser — the part of HuskyCT a student opens most, without HuskyCT.
 *
 * It is also where the helper delivers them: while this page is open, it
 * listens for the helper's messages (from HuskyCT's origin only) and stores
 * each file as it arrives.
 */
export function MaterialsSection({ openStore = openMaterialsStore }: { openStore?: () => Promise<MaterialsStore> }) {
  const { locale } = useCalendar();
  const landing = useCourseLanding();
  const landingSection = useCourseLanding("section");
  const [store, setStore] = useState<MaterialsStore | null>(null);
  const [index, setIndex] = useState<MaterialsIndex | null>(null);
  const [files, setFiles] = useState<Map<string, MaterialFileDetails>>(new Map());
  const [receive, setReceive] = useState<ReceiveState>({ phase: "idle", expected: 0, stored: 0, failed: 0 });
  const [selection, setSelection] = useState<{ landing: string | null; id: string | null } | null>(null);
  // Read once, on the first render in the browser. Nothing depends on it until
  // the stored courses load, so the server's render (all closed) never differs
  // from the first one here in anything shown.
  const [open, setOpen] = useState<Set<string>>(() => (typeof window === "undefined" ? new Set() : readOpen()));
  const [notice, setNotice] = useState<string | null>(null);
  const [usage, setUsage] = useState<number | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  // False until the saved index has been read once, so the empty state is not
  // shown for a frame to someone who has courses.
  const [ready, setReady] = useState(false);
  const [importing, setImporting] = useState(false);
  const [enqueue] = useState(createSerialQueue);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reloadState = useRef({ version: 0 });
  const syllabusRef = useRef<HTMLDivElement>(null);
  const resetReceiver = useRef<(() => void) | null>(null);

  function toggle(key: string, legacy = key) {
    setOpen((current) => {
      const next = new Set(current);
      next.delete(legacy);
      if (current.has(key) || current.has(legacy)) next.delete(key);
      else next.add(key);
      writeOpen(next);
      return next;
    });
  }

  const reload = useCallback(async (from: MaterialsStore) => {
    const state = reloadState.current;
    const version = ++state.version;
    try {
      const [nextIndex, stored] = await enqueue(() => Promise.all([
        from.getIndex(), from.fileDetails ? from.fileDetails() : from.files().then((items) => items.map(describeMaterialFile)),
      ]));
      if (version !== state.version) return;
      setIndex(nextIndex);
      setFiles(new Map(stored.map((file) => [file.key, file])));
      setUnavailable(false);
    } catch {
      if (version === state.version) setUnavailable(true);
      return;
    }

    const estimate = await navigator.storage?.estimate?.().catch(() => null);
    if (version === state.version) setUsage(estimate?.usage ?? null);
  }, [enqueue]);

  useEffect(() => {
    let cancelled = false;
    const state = reloadState.current;
    let connection: MaterialsStore | null = null;
    openStore()
      .then(async (opened) => {
        if (cancelled) {
          opened.close?.();
          return;
        }
        connection = opened;
        setStore(opened);
        await reload(opened);
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setUnavailable(true);
        setReady(true);
      });
    return () => {
      cancelled = true;
      state.version++;
      connection?.close?.();
    };
  }, [openStore, reload]);

  // The helper's deliveries. Refreshing the list after every file would redraw
  // a long page dozens of times, so it waits for a pause between files.
  useEffect(() => {
    if (!store) return;
    let active = true;
    const receiver = createMaterialsReceiver({
      store,
      enqueue,
      onChange: (state) => {
        if (!active) return;
        setReceive(state);
        if (state.phase === "receiving" && state.stored === 0 && state.failed === 0) {
          // Asked once: a store the browser may clear under pressure is not a
          // place to keep a term's files.
          navigator.storage?.persist?.().catch(() => undefined);
        }
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(() => void reload(store), state.phase === "receiving" ? 800 : 0);
      },
    });
    resetReceiver.current = receiver.reset;
    const listener = (event: MessageEvent) => {
      void receiver({ origin: event.origin, data: event.data, source: event.source as Window | null });
    };
    window.addEventListener("message", listener);
    return () => {
      active = false;
      resetReceiver.current = null;
      window.removeEventListener("message", listener);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, [store, reload, enqueue]);

  const courses = useMemo(() => index?.courses ?? [], [index]);
  const requested = selection?.landing === landing ? selection.id : landing;
  const activeFilter = courses.some((course) => materialsCourseKey(course) === requested) ? requested : null;
  const shown = activeFilter ? courses.filter((course) => materialsCourseKey(course) === activeFilter) : courses;
  const picker = typeof window !== "undefined" ? (window as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker : undefined;

  useEffect(() => {
    if (ready && activeFilter === landing && landingSection === "syllabus") syllabusRef.current?.focus();
  }, [ready, activeFilter, landing, landingSection]);

  /** Every course and group on the page, for "Expand all". */
  const everyKey = useMemo(() => {
    const keys: string[] = [];
    for (const course of courses) {
      const id = materialsCourseKey(course);
      keys.push(courseKeyOf(id));
      for (const folder of foldersIn(folderTree(course.files))) keys.push(groupKeyOf(id, folder.path.join("/")));
      for (const section of ["videos", "links", "tools"]) keys.push(groupKeyOf(id, "#" + section));
    }
    return keys;
  }, [courses]);

  function setAll(expanded: boolean) {
    const next = expanded ? new Set(everyKey) : new Set<string>();
    writeOpen(next);
    setOpen(next);
  }

  const counts = useMemo(() => {
    const fileCount = courses.reduce((total, course) => total + course.files.length, 0);
    const received = courses.reduce((total, course) => total + course.files.filter((file) => files.has(file.key)).length, 0);
    return { fileCount, received };
  }, [courses, files]);

  async function openFile(key: string, download: boolean) {
    if (!store) return;
    try {
      const file = await store.getFile(key);
      if (!file) {
        await reload(store);
        return;
      }
      const type = download ? "application/octet-stream" : materialPreviewType(file.name);
      if (!type) return;
      const url = URL.createObjectURL(file.blob.slice(0, file.blob.size, type));
      if (download) {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } else {
        window.open(url, "_blank", "noopener");
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setUnavailable(true);
    }
  }

  async function importFolder() {
    if (!store || !picker || importing) return;
    setImporting(true);
    let root: DirectoryHandle;
    try {
      root = await picker.call(window, { id: "huskyct-materials", mode: "read" });
    } catch {
      setImporting(false);
      return;
    }
    setNotice(t(locale, "materials.importing", { count: 0 }));
    try {
      const result = await enqueue(() => importMaterialsFolder(root, store, {
        onProgress: (count) => setNotice(t(locale, "materials.importing", { count })),
        parseLinks: (html) => parseLinksPage(html, (source) => new DOMParser().parseFromString(source, "text/html")),
      }));
      navigator.storage?.persist?.().catch(() => undefined);
      setNotice(t(locale, "materials.imported", result));
    } catch {
      setNotice(t(locale, "materials.importFailed"));
    } finally {
      setImporting(false);
    }
    await reload(store);
  }

  async function clearAll() {
    if (!store || !window.confirm(t(locale, "materials.clearConfirm"))) return;
    try {
      await enqueue(async () => {
        await store.clear();
        resetReceiver.current?.();
      });
      setSelection({ landing, id: null });
      setNotice(null);
      await reload(store);
    } catch {
      setUnavailable(true);
    }
  }

  function fileRow(ref: MaterialFileRef) {
    const file = files.get(ref.key);
    return (
      <li key={ref.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span className="flex min-w-0 items-center gap-2 text-sm text-[var(--c-172b41)]">
          <FileText size={15} className="shrink-0 text-[var(--c-6b7f94)]" aria-hidden />
          <span className="truncate">{file?.name ?? ref.title}</span>
          {file ? <span className="shrink-0 text-xs text-[var(--muted)]">{formatBytes(file.size)}</span> : null}
        </span>
        {file ? (
          <span className="flex shrink-0 gap-1.5">
            {materialPreviewType(file.name) ? (
              <SmallButton onClick={() => void openFile(file.key, false)}>{t(locale, "materials.open")}</SmallButton>
            ) : null}
            <SmallButton onClick={() => void openFile(file.key, true)} label={t(locale, "materials.download")}>
              <Download size={14} aria-hidden />
            </SmallButton>
          </span>
        ) : <span className="text-xs text-[var(--muted)]">{t(locale, "materials.missing")}</span>}
      </li>
    );
  }

  return (
    <section className="mt-10" aria-labelledby="materials-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{t(locale, "materials.eyebrow")}</p>
          <h2 id="materials-heading" className="font-display mt-1 text-2xl font-semibold tracking-[-0.025em]">
            {t(locale, "materials.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">{t(locale, "materials.description")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {picker ? (
            <button
              type="button"
              onClick={importFolder}
              disabled={importing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--c-cdd9e6)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--c-4e647b)] transition hover:border-[var(--c-9fb7d1)] hover:text-[var(--c-244e7a)]"
            >
              <FolderInput size={15} aria-hidden />
              {t(locale, "materials.import")}
            </button>
          ) : null}
          {courses.length > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              disabled={importing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--c-cdd9e6)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--c-4e647b)] transition hover:border-[var(--c-9fb7d1)] hover:text-[var(--c-244e7a)]"
            >
              <Trash2 size={15} aria-hidden />
              {t(locale, "materials.clear")}
            </button>
          ) : null}
        </div>
      </div>

      {receive.phase === "connected" || receive.phase === "receiving" ? (
        <p className="mt-4 rounded-xl bg-[var(--c-eef4ff)] px-4 py-3 text-sm font-semibold text-[var(--c-244e7a)]" role="status">
          {t(locale, "materials.receiving", { stored: receive.stored, total: receive.expected })}
        </p>
      ) : receive.phase === "done" ? (
        <p className="mt-4 rounded-xl bg-[var(--c-ecf8f1)] px-4 py-3 text-sm font-semibold text-[var(--c-1d6b43)]" role="status">
          {t(locale, "materials.received", { stored: receive.stored })}
          {receive.failed ? t(locale, "materials.receivedFailed", { count: receive.failed }) : ""}
        </p>
      ) : receive.phase === "failed" ? (
        <p className="mt-4 text-sm text-[var(--c-b3412e)]" role="status">{t(locale, "materials.transferFailed")}</p>
      ) : null}
      {notice ? (
        <p className="mt-4 rounded-xl bg-[var(--c-f4f7fb)] px-4 py-3 text-sm text-[var(--c-31506f)]" role="status">
          {notice}
        </p>
      ) : null}
      {unavailable ? <p className="mt-4 text-sm text-[var(--c-b3412e)]" role="status">{t(locale, "materials.unavailable")}</p> : null}

      {!ready ? (
        <ListSkeleton label={t(locale, "common.loading")} />
      ) : courses.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[var(--c-d7e1ec)] bg-[var(--c-fafcff)] p-5">
          <p className="text-sm font-semibold text-[var(--c-31506f)]">{t(locale, "materials.emptyTitle")}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{t(locale, "materials.emptyBody")}</p>
          <Link href="/helper" className="tap-link mt-3 inline-flex text-sm font-semibold text-[var(--link)] hover:underline">
            {t(locale, "materials.emptyCta")}
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Chip active={activeFilter === null} onClick={() => setSelection({ landing, id: null })}>
              {t(locale, "materials.allCourses")}
            </Chip>
            {courses.map((course) => {
              const id = materialsCourseKey(course);
              return <Chip key={id} active={activeFilter === id} onClick={() => setSelection({ landing, id })}>
                {course.code ?? course.id}
                {course.term ? <span className="font-normal opacity-75">{course.term}</span> : null}
                <span className="opacity-70">{course.files.length}</span>
              </Chip>;
            })}
            <span className="text-xs text-[var(--muted)]">
              {t(locale, "materials.summary", { received: counts.received, files: counts.fileCount })}
              {usage !== null ? " · " + t(locale, "materials.usage", { used: formatBytes(usage) }) : ""}
            </span>
            <span className="ml-auto flex gap-3 text-xs font-semibold">
              <button type="button" onClick={() => setAll(true)} className="text-[var(--link)] hover:underline">
                {t(locale, "materials.expandAll")}
              </button>
              <button type="button" onClick={() => setAll(false)} className="text-[var(--link)] hover:underline">
                {t(locale, "materials.collapseAll")}
              </button>
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {shown.map((course) => {
              const id = materialsCourseKey(course);
              const outline = huskyctCourseUrl(course);
              const videos = course.links.filter((link) => link.kind === "video");
              const links = course.links.filter((link) => link.kind === "link");
              const syllabusFiles = course.files.filter((file) => isSyllabus(file.title, file.path));
              const syllabusLinks = course.links.filter((link) => isSyllabus(link.title, link.path));
              const courseKey = courseKeyOf(id);
              const legacyCourseKey = courseKeyOf(course.id);
              // Picking a course with its chip is asking to see it.
              const courseOpen = open.has(courseKey) || open.has(legacyCourseKey) || activeFilter === id;
              const missing = course.files.filter((file) => !files.has(file.key)).length;
              const group = (name: string) => groupKeyOf(id, name);
              const legacyGroup = (name: string) => groupKeyOf(course.id, name);
              const groupOpen = (name: string) => open.has(group(name)) || open.has(legacyGroup(name));
              const toggleGroup = (name: string) => toggle(group(name), legacyGroup(name));
              return (
                <article
                  key={id}
                  className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] shadow-[0_8px_30px_rgba(31,58,92,0.05)]"
                >
                  <Toggle
                    open={courseOpen}
                    onToggle={() => toggle(courseKey, legacyCourseKey)}
                    className="w-full px-5 py-4"
                    title={<span className="font-display text-lg font-semibold text-[var(--c-172b41)]">{course.code ?? course.id}</span>}
                    detail={
                      t(locale, "materials.courseSummary", {
                        files: course.files.length,
                        videos: videos.length,
                        links: links.length + course.tools.length,
                      }) + (missing ? " · " + t(locale, "materials.courseMissing", { count: missing }) : "")
                    }
                  />

                  {courseOpen ? (
                    <div className="rise-in border-t border-[var(--c-eef2f6)] px-5 pb-4">
                      {syllabusFiles.length || syllabusLinks.length ? (
                        <div ref={activeFilter === id ? syllabusRef : undefined} tabIndex={-1} className="mt-3 rounded-lg bg-[var(--c-f4f7fb)] p-3">
                          <h3 className="text-sm font-semibold text-[var(--ink)]">{t(locale, "courses.syllabus")}</h3>
                          <ul className="divide-y divide-[var(--line)]">
                            {syllabusFiles.map(fileRow)}
                            {syllabusLinks.map((link, index) => (
                              <li key={`${link.url}:${index}`}>
                                <a href={link.url} target="_blank" rel="noopener noreferrer" className="tap-link inline-flex text-sm text-[var(--link)] hover:underline">{link.title}</a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <FolderView
                        node={folderTree(course.files)}
                        isOpen={(folder) => groupOpen(folder.path.join("/"))}
                        onToggle={(folder) => toggleGroup(folder.path.join("/"))}
                        renderFile={fileRow}
                      />

                      <LinkGroup
                        heading={t(locale, "materials.videos")}
                        items={videos}
                        open={groupOpen("#videos")}
                        onToggle={() => toggleGroup("#videos")}
                        icon={<PlayCircle size={15} className="shrink-0 text-[var(--c-6b7f94)]" aria-hidden />}
                      />
                      <LinkGroup
                        heading={t(locale, "materials.links")}
                        items={links}
                        open={groupOpen("#links")}
                        onToggle={() => toggleGroup("#links")}
                        icon={<ExternalLink size={15} className="shrink-0 text-[var(--c-6b7f94)]" aria-hidden />}
                      />
                      <LinkGroup
                        heading={t(locale, "materials.tools")}
                        items={course.tools.map((tool) => ({ ...tool, url: tool.url ?? outline }))}
                        open={groupOpen("#tools")}
                        onToggle={() => toggleGroup("#tools")}
                        icon={<Wrench size={15} className="shrink-0 text-[var(--c-6b7f94)]" aria-hidden />}
                      />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
        active ? "bg-[var(--navy)] text-white" : "border border-[var(--c-cdd9e6)] bg-[var(--surface)] text-[var(--c-4e647b)] hover:border-[var(--c-9fb7d1)]"
      }`}
    >
      {children}
    </button>
  );
}

function SmallButton({ onClick, label, children }: { onClick: () => void; label?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex h-7 items-center rounded-md border border-[var(--c-cdd9e6)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--c-244e7a)] transition hover:border-[var(--c-9fb7d1)]"
    >
      {children}
    </button>
  );
}

/**
 * One folder's files, then its folders, each closed until opened. At the top
 * of a course the files are shown directly: the course is already the folder.
 */
function FolderView({
  node,
  isOpen,
  onToggle,
  renderFile,
}: {
  node: FolderNode<MaterialFileRef>;
  isOpen: (folder: FolderNode<MaterialFileRef>) => boolean;
  onToggle: (folder: FolderNode<MaterialFileRef>) => void;
  renderFile: (file: MaterialFileRef) => React.ReactNode;
}) {
  return (
    <>
      {node.items.length ? <ul className="mt-2 divide-y divide-[var(--c-eef2f6)]">{node.items.map(renderFile)}</ul> : null}
      {node.children.map((child) => {
        const childOpen = isOpen(child);
        return (
          <div key={child.name} className="mt-2">
            <Toggle
              open={childOpen}
              onToggle={() => onToggle(child)}
              icon={<Folder size={14} className="shrink-0 text-[var(--c-6b7f94)]" aria-hidden />}
              title={<span className="text-sm font-semibold text-[var(--c-31506f)]">{child.name}</span>}
              detail={String(child.total)}
            />
            {childOpen ? (
              <div className="rise-in ml-5 border-l border-[var(--c-eef2f6)] pl-3">
                <FolderView node={child} isOpen={isOpen} onToggle={onToggle} renderFile={renderFile} />
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

/** A header that opens and closes what is under it. */
function Toggle({
  open,
  onToggle,
  title,
  detail,
  icon,
  className = "",
}: {
  open: boolean;
  onToggle: () => void;
  title: React.ReactNode;
  detail?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`flex min-w-0 items-center gap-2 text-left transition hover:opacity-80 ${className}`}
    >
      <ChevronRight
        size={16}
        className={`shrink-0 text-[var(--c-6b7f94)] transition-transform ${open ? "rotate-90" : ""}`}
        aria-hidden
      />
      {icon}
      <span className="min-w-0 truncate">{title}</span>
      {detail ? <span className="shrink-0 text-xs font-semibold text-[var(--muted)]">{detail}</span> : null}
    </button>
  );
}

function LinkGroup({
  heading,
  items,
  open,
  onToggle,
  icon,
}: {
  heading: string;
  items: Array<{ path: string[]; title: string; url: string | null }>;
  open: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-3">
      <Toggle
        open={open}
        onToggle={onToggle}
        title={<span className="text-sm font-semibold text-[var(--c-31506f)]">{heading}</span>}
        detail={String(items.length)}
      />
      {open ? (
        <ul className="rise-in ml-6 mt-1.5 space-y-1.5">
          {items.map((item, i) => (
            <li key={i} className="flex min-w-0 items-center gap-2 text-sm text-[var(--c-172b41)]">
              {icon}
              {item.url ? (
                <a href={item.url} target="_blank" rel="noreferrer" className="truncate text-[var(--link)] hover:underline">
                  {item.title}
                </a>
              ) : (
                <span className="truncate">{item.title}</span>
              )}
              {item.path.length ? <span className="shrink-0 text-xs text-[var(--muted)]">{item.path.join(" / ")}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
