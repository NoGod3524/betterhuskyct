import assert from "node:assert/strict";
import { after, test } from "node:test";

import { CHANGES_KEY, createChangeId, parseChanges } from "../src/lib/changes.ts";
import { parseSeenFiles, SEEN_FILES_KEY } from "../src/lib/seen.ts";
import { BACKGROUND_PROTOCOL } from "../src/lib/background-sync.ts";
import { t } from "../src/lib/i18n.ts";
import { type MaterialsStore } from "../src/lib/materials.ts";
import { installDom } from "./support/dom.ts";
import { markSynced } from "./support/synced.ts";
import { memoryGradesStore, memoryMaterialsStore } from "./support/memory-stores.ts";

/**
 * The Materials page, rendered with the real provider around it and a store in
 * memory in place of IndexedDB.
 */
const dom = installDom();
const { createElement, act, Fragment } = await import("react");
const { createRoot } = await import("react-dom/client");
const { HelperDeliveries } = await import("../src/components/helper-deliveries.tsx");
const { MaterialsSection } = await import("../src/components/materials-section.tsx");
const { CalendarProvider } = await import("../src/components/calendar-provider.tsx");

const { window } = dom;
after(() => dom.uninstall());

const FILE_URL = "https://lms.uconn.edu/bbcswebdav/pid-1-dt-content-rid-1_1/xid-1_1";
const MISSING_URL = "https://lms.uconn.edu/bbcswebdav/pid-2-dt-content-rid-2_1/xid-2_1";

async function seeded(): Promise<MaterialsStore> {
  const store = memoryMaterialsStore();
  await store.putIndex({
    version: 1,
    term: "Fall 2026",
    updatedAt: "2026-09-27T12:00:00.000Z",
    courses: [
      {
        id: "_203765_1",
        code: "MATH 1070Q",
        files: [
          { key: FILE_URL, path: ["Week 1 - Section 4.1"], title: "Section 4.1 PDF.pdf" },
          { key: MISSING_URL, path: [], title: "Syllabus.pdf" },
        ],
        links: [{ path: ["Week 1 - Section 4.1"], title: "Section 4.1 - Lecture", url: "https://www.youtube.com/embed/abc", kind: "video" }],
        tools: [{ path: [], title: "Cengage WebAssign" }],
      },
    ],
  });
  await store.putFile({
    key: FILE_URL,
    name: "Section 4.1 PDF.pdf",
    type: "application/pdf",
    size: 1689443,
    blob: new Blob(["%PDF"], { type: "application/pdf" }),
    savedAt: "2026-09-27T12:00:00.000Z",
  });
  return store;
}

async function render(store: MaterialsStore | null, course?: string) {
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  const openStore = async () => store ?? memoryMaterialsStore();
  // The receivers sit in the shell in the app, so they are mounted here too.
  await act(async () =>
    root.render(
      createElement(CalendarProvider, {
        initialNow: new Date().toISOString(),
        children: createElement(
          Fragment,
          null,
          createElement(HelperDeliveries, { openMaterials: openStore, openGrades: async () => memoryGradesStore() }),
          createElement(MaterialsSection, { openStore, course }),
        ),
      }),
    ),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  const button = (label: string) =>
    [...container.querySelectorAll("button")].find((b) => (b.textContent ?? "").includes(label));
  return {
    text: () => container.textContent ?? "",
    click: async (label: string) => {
      const target = button(label);
      assert.ok(target, `no button "${label}"`);
      await act(async () => (target as unknown as HTMLButtonElement).click());
    },
    /** A button with no text, found by its label. */
    clickLabel: async (label: string) => {
      const target = container.querySelector(`button[aria-label="${label}"]`);
      assert.ok(target, `no button labelled "${label}"`);
      await act(async () => (target as unknown as HTMLButtonElement).click());
    },
    unmount: () => act(async () => root.unmount()),
  };
}

test("each course starts closed, with a line saying what is in it", async () => {
  window.localStorage.clear();
  const view = await render(await seeded());
  const text = view.text();

  assert.ok(text.includes("MATH 1070Q"));
  assert.ok(text.includes(t("en", "materials.courseSummary", { files: 2, videos: 1, links: 1 })));
  assert.ok(text.includes(t("en", "materials.courseMissing", { count: 1 })));
  assert.ok(!text.includes("Section 4.1 PDF.pdf"), "a closed course showed its files");
  assert.ok(text.includes(t("en", "materials.summary", { received: 1, files: 2 })));
  await view.unmount();
});

test("opening the app retries a pending file notice without blocking materials when the log is full", async () => {
  let attempts = 0;
  const store = { ...await seeded(), flushChanges: async () => { attempts++; throw new Error("change log full"); } };
  const view = await render(store);
  assert.equal(attempts, 1);
  assert.ok(view.text().includes("MATH 1070Q"));
  await view.unmount();
});

test("opening a course shows its own files and its folders; opening a folder shows what is in it", async () => {
  window.localStorage.clear();
  const view = await render(await seeded());

  await view.click("MATH 1070Q" + t("en", "materials.courseSummary", { files: 2, videos: 1, links: 1 }).slice(0, 5));
  // The course's own files are right there, marked when not yet received.
  assert.ok(view.text().includes("Syllabus.pdf"));
  assert.ok(view.text().includes(t("en", "materials.missing")), "a file not yet received is not marked");
  assert.ok(view.text().includes("Week 1 - Section 4.1"));
  assert.ok(!view.text().includes("Section 4.1 PDF.pdf"), "a closed folder showed its files");

  await view.click("Week 1 - Section 4.1");
  assert.ok(view.text().includes("Section 4.1 PDF.pdf"));
  assert.ok(view.text().includes("1.6 MB"), "the stored file's size is missing");
  await view.unmount();
});

test("Open shows a PDF in a tab, but a page that could run (HTML, SVG) is saved to disk and never opened", async () => {
  window.localStorage.clear();
  const store = await seeded();
  const HTML_URL = "https://lms.uconn.edu/bbcswebdav/pid-3-dt-content-rid-3_1/xid-3_1";
  const SVG_URL = "https://lms.uconn.edu/bbcswebdav/pid-4-dt-content-rid-4_1/xid-4_1";
  const index = (await store.getIndex())!;
  index.courses[0].files.push({ key: HTML_URL, path: [], title: "notes.html" }, { key: SVG_URL, path: [], title: "picture.svg" });
  await store.putIndex(index);
  const bytes = (type: string) => new Blob(["<script>1</script>"], { type });
  await store.putFile({ key: HTML_URL, name: "notes.html", type: "text/html", size: 18, blob: bytes("text/html"), savedAt: "2026-09-27T12:00:00.000Z" });
  await store.putFile({ key: SVG_URL, name: "picture.svg", type: "image/svg+xml", size: 18, blob: bytes("image/svg+xml"), savedAt: "2026-09-27T12:00:00.000Z" });

  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => undefined;
  const opened: string[] = [];
  const saved: string[] = [];
  const realOpen = window.open;
  window.open = ((url: string) => (opened.push(url), null)) as typeof window.open;
  const realClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    saved.push(this.download);
  };

  const view = await render(store);
  await view.click("MATH 1070Q");
  const openButtons = () => [...window.document.querySelectorAll("button")].filter((b) => (b.textContent ?? "").includes(t("en", "materials.open")));
  const pressOpen = async (name: string) => {
    const row = [...window.document.querySelectorAll("li")].find((li) => (li.textContent ?? "").includes(name));
    const button = row && [...row.querySelectorAll("button")].find((b) => (b.textContent ?? "").includes(t("en", "materials.open")));
    assert.ok(button, "no Open for " + name);
    await act(async () => (button as unknown as HTMLButtonElement).click());
  };
  assert.ok(openButtons().length >= 2);

  await view.click("Week 1 - Section 4.1");
  await pressOpen("Section 4.1 PDF.pdf");
  await pressOpen("notes.html");
  await pressOpen("picture.svg");

  window.open = realOpen;
  window.HTMLAnchorElement.prototype.click = realClick;
  URL.createObjectURL = realCreate;
  URL.revokeObjectURL = realRevoke;

  assert.equal(opened.length, 1, "only the PDF may be opened in a tab: " + JSON.stringify(opened));
  assert.deepEqual(saved, ["notes.html", "picture.svg"]);
  await view.unmount();
});

test("expand all opens everything, and what is open is remembered", async () => {
  window.localStorage.clear();
  const first = await render(await seeded());
  await first.click(t("en", "materials.expandAll"));
  assert.ok(first.text().includes("Section 4.1 PDF.pdf"));
  assert.ok(first.text().includes("Section 4.1 - Lecture"));
  assert.ok(first.text().includes("Cengage WebAssign"));
  await first.unmount();

  const again = await render(await seeded());
  assert.ok(again.text().includes("Section 4.1 PDF.pdf"), "the open courses were forgotten");
  await again.click(t("en", "materials.collapseAll"));
  assert.ok(!again.text().includes("Section 4.1 PDF.pdf"));
  await again.unmount();
});

test("while the saved courses are being read the page shows placeholders, not the empty state", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const base = await seeded();
  const slow: MaterialsStore = {
    ...base,
    getIndex: async () => {
      await gate;
      return base.getIndex();
    },
  };
  const view = await render(slow);

  assert.ok(view.text().includes(t("en", "common.loading")), "no placeholder while reading");
  assert.ok(!view.text().includes(t("en", "materials.emptyTitle")), "the empty state flashed before the courses arrived");

  await act(async () => {
    release();
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

  assert.ok(!view.text().includes(t("en", "common.loading")));
  assert.ok(view.text().includes("MATH 1070Q"));
  await view.unmount();
});

test("before anything is synced, the page shows example files, marked as such, with nothing to clear", async () => {
  window.localStorage.clear();
  const view = await render(null);
  try {
    assert.ok(view.text().includes(t("en", "demo.sectionNote")));
    assert.ok(view.text().includes("CSE 2050"));
    assert.ok(!view.text().includes(t("en", "materials.clear")));
  } finally { await view.unmount(); }
});

test("once this browser has synced, with nothing stored, the page says how to get materials here", async () => {
  markSynced(window);
  const view = await render(null);
  try {
    assert.ok(view.text().includes(t("en", "materials.emptyTitle")));
  } finally {
    await view.unmount();
    window.localStorage.clear();
  }
});

// --- getting the files onto the computer ----------------------------------------------------

const browser = window as unknown as { showDirectoryPicker?: unknown };

test("with no file arrived there is nothing to export, so no export buttons", async () => {
  const empty = memoryMaterialsStore();
  await empty.putIndex({
    version: 1,
    term: "Fall 2026",
    updatedAt: "2026-09-27T12:00:00.000Z",
    courses: [{ id: "_1_1", code: "MATH 1070Q", files: [{ key: MISSING_URL, path: [], title: "Syllabus.pdf" }], links: [], tools: [] }],
  });
  const view = await render(empty);

  assert.ok(!view.text().includes(t("en", "materials.exportZip")));
  assert.ok(!view.text().includes(t("en", "materials.exportFolder")));
  await view.unmount();
});

test("a browser that cannot write to a folder is offered the ZIP, and pressing it downloads one", async () => {
  delete browser.showDirectoryPicker;
  const made: Blob[] = [];
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  URL.createObjectURL = (blob: Blob) => (made.push(blob), "blob:test");
  URL.revokeObjectURL = () => undefined;
  const clicked: string[] = [];
  const view = await render(await seeded());
  const realClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    clicked.push(this.download);
  };

  assert.ok(!view.text().includes(t("en", "materials.exportFolder")), "a folder button without a folder picker");
  await view.click(t("en", "materials.exportZip"));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  window.HTMLAnchorElement.prototype.click = realClick;
  URL.createObjectURL = realCreate;
  URL.revokeObjectURL = realRevoke;

  assert.deepEqual(clicked, ["HuskyCT Fall 2026.zip"]);
  assert.equal(made.length, 1);
  assert.equal(made[0].type, "application/zip");
  // The one file that arrived is in it; the page says one listed file did not.
  assert.ok(view.text().includes(t("en", "materials.zipped", { name: "HuskyCT Fall 2026.zip", count: 1 })));
  assert.ok(view.text().includes(t("en", "materials.exportMissing", { count: 1 })));
  await view.unmount();
});

test("a course, and a folder in it, each have a download of their own", async () => {
  window.localStorage.clear();
  delete browser.showDirectoryPicker;
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => undefined;
  const clicked: string[] = [];
  const realClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    clicked.push(this.download);
  };
  const view = await render(await seeded());
  const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 50))));

  await view.clickLabel(t("en", "materials.downloadPart", { name: "MATH 1070Q" }));
  await settle();
  await view.click("MATH 1070Q" + t("en", "materials.courseSummary", { files: 2, videos: 1, links: 1 }).slice(0, 5));
  await view.clickLabel(t("en", "materials.downloadPart", { name: "Week 1 - Section 4.1" }));
  await settle();

  window.HTMLAnchorElement.prototype.click = realClick;
  URL.createObjectURL = realCreate;
  URL.revokeObjectURL = realRevoke;
  assert.deepEqual(clicked, ["MATH 1070Q.zip", "MATH 1070Q - Week 1 - Section 4.1.zip"]);
  await view.unmount();
});

test("a browser that can write to a folder saves there, and says what it did", async () => {
  const written = new Map<string, string>();
  const dir = (path: string): unknown => ({
    kind: "directory",
    name: path || "picked",
    async getDirectoryHandle(name: string) {
      return dir(path + "/" + name);
    },
    async getFileHandle(name: string, options?: { create?: boolean }) {
      const full = path + "/" + name;
      if (!options?.create && !written.has(full)) throw new Error("NotFoundError");
      return {
        kind: "file",
        async getFile() {
          return { size: (written.get(full) ?? "").length };
        },
        async createWritable() {
          let data: Blob | string = "";
          return {
            async write(next: Blob | string) {
              data = next;
            },
            async close() {
              written.set(full, typeof data === "string" ? data : await data.text());
            },
          };
        },
      };
    },
  });
  browser.showDirectoryPicker = async () => dir("");
  const view = await render(await seeded());

  await view.click(t("en", "materials.exportFolder"));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  delete browser.showDirectoryPicker;

  assert.deepEqual([...written.keys()].sort(), [
    "/HuskyCT Fall 2026/MATH 1070Q/Week 1 - Section 4.1/Section 4.1 PDF.pdf",
    "/HuskyCT Fall 2026/links and videos.html",
  ]);
  assert.equal(written.get("/HuskyCT Fall 2026/MATH 1070Q/Week 1 - Section 4.1/Section 4.1 PDF.pdf"), "%PDF");
  assert.ok(view.text().includes(t("en", "materials.exported", { saved: 1, skipped: 0, failed: 0, folder: "HuskyCT Fall 2026" })));
  await view.unmount();
});

test("closing the folder picker without choosing leaves the page as it was", async () => {
  browser.showDirectoryPicker = async () => {
    throw new Error("AbortError");
  };
  const view = await render(await seeded());

  await view.click(t("en", "materials.exportFolder"));
  delete browser.showDirectoryPicker;

  assert.ok(view.text().includes(t("en", "materials.exportPick")), "the hint about the Desktop was not shown");
  assert.ok(!view.text().includes(t("en", "materials.exportFailed")));
  await view.unmount();
});

test("a course visit reads rendered files, leaving closed folders and shared keys in other courses unread", async () => {
  const storage = window.localStorage;
  storage.clear();
  const store = await seeded();
  const index = (await store.getIndex())!;
  const math = index.courses[0];
  const other = { ...math, id: "_111_1", code: "STAT 1000Q", files: [math.files[1]] };
  await store.putIndex({ ...index, courses: [math, other] });
  const entries = [math, other].flatMap((course) => course.files.map((file) => ({
    id: createChangeId("file-new", "id:" + course.id, file.key), at: new Date().toISOString(),
    kind: "file-new", courseCode: course.code, title: file.title, ref: { page: "/materials", id: file.key }, read: false,
  })));
  storage.setItem(CHANGES_KEY, JSON.stringify({ version: 1, entries, baselines: [] }));
  storage.setItem(SEEN_FILES_KEY, '["already-seen"]');
  const view = await render(store, "MATH 1070Q");
  assert.ok(view.text().includes("Syllabus.pdf") && !view.text().includes("Section 4.1 PDF.pdf"));
  await view.unmount();
  const saved = parseChanges(storage.getItem(CHANGES_KEY));
  assert.deepEqual(saved.entries.filter((entry) => entry.read).map((entry) => entry.id), [entries[1].id]);
  assert.deepEqual(parseSeenFiles(storage.getItem(SEEN_FILES_KEY)), ["already-seen", entries[1].id]);
  const reopened = await render(store, "MATH 1070Q");
  await reopened.click("Week 1 - Section 4.1");
  await reopened.click("Week 1 - Section 4.1");
  await reopened.unmount();
  const remaining = parseChanges(storage.getItem(CHANGES_KEY)).entries.filter((row) => !row.read);
  assert.deepEqual(remaining.map((entry) => entry.id), [entries[2].id]);
});

test("a click requests just the missing file and downloads only after storage succeeds", async () => {
  window.localStorage.clear();
  const store = await seeded();
  const originalPost = window.postMessage;
  const click = window.HTMLAnchorElement.prototype.click;
  const put = store.putFile;
  const requested: string[] = [];
  const saved: string[] = [];
  let full = true;
  store.putFile = async (file) => {
    if (full) throw new Error("Full");
    await put(file);
  };
  window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) { saved.push(this.download); };
  window.postMessage = ((message: { kind: string; requestId: string; key: string }) => {
    if (message.kind === "material") requested.push(message.key);
    const response = message.kind === "status" ? { ok: true, materialDownload: true }
      : { ok: true, file: { key: message.key, type: "application/pdf", data: btoa("sample") } };
    window.dispatchEvent(new window.MessageEvent("message", { source: window as never, origin: window.location.origin,
      data: { protocol: BACKGROUND_PROTOCOL, kind: "response", target: "app", requestId: message.requestId, response } }));
  }) as typeof window.postMessage;
  const view = await render(store);
  try {
    assert.deepEqual(requested, []);
    await view.click("Syllabus.pdf");
    assert.deepEqual(requested, [MISSING_URL]);
    assert.deepEqual(saved, []);
    assert.equal(await store.getFile(MISSING_URL), null);
    full = false;
    await view.click("Syllabus.pdf");
    assert.deepEqual(saved, ["Syllabus.pdf"]);
    assert.equal(await (await store.getFile(MISSING_URL))?.blob.text(), "sample");
    assert.deepEqual(requested, [MISSING_URL, MISSING_URL]);
    assert.ok(view.text().includes(t("en", "materials.open")));
  } finally {
    await view.unmount();
    window.postMessage = originalPost;
    window.HTMLAnchorElement.prototype.click = click;
  }
});
