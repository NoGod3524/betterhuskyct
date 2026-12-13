import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { diffBackgroundSnapshot } from "../tools/extension/background-diff.js";
import type { SyncPayload } from "../src/lib/sync.ts";
import { BACKGROUND_PROTOCOL } from "../src/lib/background-sync.ts";
import { CHANGES_KEY, markChangesRead, mergeChangeStores, parseChanges, saveChanges, type ChangeEntry, type ChangesStore } from "../src/lib/changes.ts";
import { buildSyncPayload, serialiseSyncPayload } from "../src/lib/sync.ts";
import { EMPTY_COURSE_BOOK } from "../src/lib/courses.ts";
import { openGradesStore, GRADES_STORAGE_KEY } from "../src/lib/grades-store.ts";
import type { GradesSnapshot } from "../src/lib/grades.ts";
import { installDom } from "./support/dom.ts";
import { memoryMaterialsStore } from "./support/memory-stores.ts";

const dom = installDom();
const { window } = dom;
const { createElement, act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { CalendarProvider } = await import("../src/components/calendar-provider.tsx");
const { BackgroundDeliveries } = await import("../src/components/background-deliveries.tsx");
const at = new Date().toISOString();
const originalPost = window.postMessage.bind(window);
const posted: Array<Record<string, unknown>> = [];
window.postMessage = ((message: Record<string, unknown>) => { posted.push(message); }) as typeof window.postMessage;
after(async () => { window.postMessage = originalPost; await dom.uninstall(); });
beforeEach(() => { window.localStorage.clear(); posted.length = 0; });

function reading(score: number): GradesSnapshot {
  return { version: 1, term: null, takenAt: at, courses: [{ id: "_1_1", code: "MATH 1131Q", items: [{ id: "_1_1", title: "Homework", earned: score, possible: 100, status: null, label: null }] }] };
}
const history = (entries: ChangeEntry[] = []): ChangesStore => ({ version: 1, entries, baselines: [] });
const change = (id: string, from: string, to: string): ChangeEntry => ({ id, at, kind: "grade", courseCode: "MATH 1131Q", title: "Homework", detail: { from, to }, ref: { page: "/grades", id: "_1_1" }, read: false });
function offer(changes: ChangesStore = history()) {
  return { protocol: BACKGROUND_PROTOCOL, target: "app", kind: "offer", leaseId: "lease-1", snapshot: {
    version: 1, revision: "revision-1", at,
    tasks: JSON.parse(serialiseSyncPayload(buildSyncPayload({ feeds: [], completedIds: [], courses: EMPTY_COURSE_BOOK, now: new Date(at) }))),
    grades: reading(90), materials: { version: 1, term: null, updatedAt: at, courses: [] },
    status: { dueDates: true, todo: true, courses: [{ id: "_1_1", code: "MATH 1131Q", announcements: true, grades: true, files: true }] },
  }, changes };
}
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
async function mount() {
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  let opened = 0;
  let failMaterials = false;
  const materials = memoryMaterialsStore();
  materials.receiveBackground = async (index, incoming, _report, files = []) => {
    for (const file of files) await materials.putFile(file);
    if (failMaterials) throw new Error("full");
    await materials.putIndex(index);
    const merged = mergeChangeStores(parseChanges(window.localStorage.getItem(CHANGES_KEY)), incoming, new Date());
    window.localStorage.setItem(CHANGES_KEY, JSON.stringify(merged));
  };
  await act(async () => root.render(createElement(CalendarProvider, { initialNow: at, children: createElement(BackgroundDeliveries, {
    openGrades: async () => { opened++; return openGradesStore(); }, openMaterials: async () => { opened++; return materials; },
  }) })));
  await settle();
  return {
    materials,
    opened: () => opened,
    failMaterials: (value: boolean) => { failMaterials = value; },
    send: async (data: unknown, origin = window.location.origin, source: unknown = window) => {
      await act(async () => { window.dispatchEvent(new window.MessageEvent("message", { data, origin, source: source as never })); });
      await settle();
    },
    unmount: async () => { await act(async () => root.unmount()); container.remove(); },
  };
}

test("without a valid same-window offer, no background store opens and nothing is acknowledged", async () => {
  const view = await mount();
  await view.send(offer(), "https://attacker.example");
  await view.send(offer(), window.location.origin, {});
  await view.send({ ...offer(), snapshot: { bad: true } });
  assert.equal(view.opened(), 0);
  assert.equal(posted.filter(message => message.kind === "ack").length, 0);
  await view.unmount();
});

test("a background 80→85→90 history never gets an invented app-side 80→90 transition", async () => {
  const store = await openGradesStore();
  await store.put(reading(80));
  const view = await mount();
  await view.send(offer(history([change("80-85", "80/100", "85/100"), change("85-90", "85/100", "90/100")])));
  assert.equal(JSON.parse(window.localStorage.getItem(GRADES_STORAGE_KEY)!).courses[0].items[0].earned, 90);
  assert.deepEqual(parseChanges(window.localStorage.getItem(CHANGES_KEY)).entries.map(entry => entry.id).sort(), ["80-85", "85-90"]);
  assert.equal(posted.filter(message => message.kind === "ack").length, 1);
  assert.equal(JSON.parse(window.localStorage.getItem("huskypilot.syncStatus.v1")!).lastSync, at, "delivery time replaced the source reading time");
  await view.unmount();
});

test("a real background poll does not make the foreground's read grade change unread again", async () => {
  const times = [0, 60_000, 120_000].map(offset => new Date(Date.parse(at) + offset).toISOString());
  const sample = (score: number, takenAt: string) => ({ ...reading(score), takenAt });
  const baselineOffer = offer().snapshot;
  baselineOffer.at = times[0];
  baselineOffer.grades = sample(80, times[0]);
  const baseline = diffBackgroundSnapshot(null, baselineOffer, history(), new Date(times[0]));
  const store = await openGradesStore();
  await store.receive!(sample(80, times[0]));
  await store.receive!(sample(90, times[1]));
  const read = markChangesRead(parseChanges(window.localStorage.getItem(CHANGES_KEY)));
  saveChanges(window.localStorage, read);
  const later = { ...baselineOffer, at: times[2], revision: "later", grades: sample(90, times[2]) };
  const polled = diffBackgroundSnapshot(baseline.snapshot, later, baseline.changes, new Date(times[2]));
  assert.equal(polled.added.length, 1, "the independent background baseline should detect the transition");
  await store.receiveBackground!(polled.snapshot.grades, polled.changes, polled.snapshot.status);
  await store.receiveBackground!(polled.snapshot.grades, polled.changes, polled.snapshot.status);
  assert.deepEqual(parseChanges(window.localStorage.getItem(CHANGES_KEY)), read);
  assert.equal((await store.get())!.courses[0].items[0].earned, 90);
});

test("failed grade polls do not advance the retained baseline and resurrect a read foreground change", async () => {
  const samples = [80, 90, 80, 90].map((score, minute) => {
    const incoming = offer().snapshot;
    incoming.at = new Date(Date.parse(at) + minute * 60_000).toISOString();
    incoming.grades = { ...reading(score), takenAt: incoming.at };
    return incoming;
  });
  const store = await openGradesStore();
  await store.receive!(samples[0].grades);
  await store.receive!(samples[1].grades);
  const read = markChangesRead(parseChanges(window.localStorage.getItem(CHANGES_KEY)));
  saveChanges(window.localStorage, read);
  let pending = diffBackgroundSnapshot(null, samples[0], history(), new Date(samples[0].at));
  samples[2].status.courses[0].grades = false;
  samples[2].grades.courses = [];
  for (const incoming of samples.slice(2)) pending = diffBackgroundSnapshot(pending.snapshot, incoming, pending.changes, new Date(incoming.at));
  await store.receiveBackground!(pending.snapshot.grades, pending.changes, pending.snapshot.status);
  assert.deepEqual(parseChanges(window.localStorage.getItem(CHANGES_KEY)), read);
});

test("reading another course does not advance the retained foreground grade baseline", async () => {
  const samples = [80, 90, 10, 90].map((score, minute) => {
    const incoming = offer().snapshot;
    incoming.at = new Date(Date.parse(at) + minute * 60_000).toISOString();
    incoming.grades = { ...reading(score), takenAt: incoming.at };
    return incoming;
  });
  const baseline = diffBackgroundSnapshot(null, samples[0], history(), new Date(samples[0].at));
  const pending = diffBackgroundSnapshot(baseline.snapshot, samples[1], baseline.changes, new Date(samples[1].at));
  const store = await openGradesStore();
  await store.receive!(samples[0].grades);
  samples[2].grades.courses[0].id = "_2_1";
  await store.receive!(samples[2].grades);
  await store.receive!(samples[3].grades);
  const read = markChangesRead(parseChanges(window.localStorage.getItem(CHANGES_KEY)));
  saveChanges(window.localStorage, read);
  await store.receiveBackground!(pending.snapshot.grades, pending.changes, pending.snapshot.status);
  const saved = parseChanges(window.localStorage.getItem(CHANGES_KEY));
  assert.equal(saved.entries.length, 1);
  assert.equal(saved.entries[0].read, true);
});

test("a background course newer than its saved reading is accepted even after another course was read later", async () => {
  const store = await openGradesStore();
  await store.receive!(reading(80));
  const other = { ...reading(10), takenAt: new Date(Date.parse(at) + 120_000).toISOString() };
  other.courses[0].id = "_2_1";
  await store.receive!(other);
  const incoming = { ...reading(90), takenAt: new Date(Date.parse(at) + 60_000).toISOString() };
  await store.receiveBackground!(incoming, history(), offer().snapshot.status);
  const saved = (await store.get())!;
  assert.equal(saved.courses.find(course => course.id === "_1_1")?.items[0].earned, 90);
  assert.equal(saved.courses.find(course => course.id === "_1_1")?.observedAt, incoming.takenAt);
  assert.equal(saved.courses.find(course => course.id === "_2_1")?.observedAt, other.takenAt);
  assert.equal(saved.takenAt, other.takenAt);
});

test("real polls while the app is closed retain each intermediate grade transition", async () => {
  const store = await openGradesStore();
  const snapshots = [80, 85, 90].map((score, minute) => {
    const incoming = offer().snapshot;
    incoming.at = new Date(Date.parse(at) + minute * 60_000).toISOString();
    incoming.grades = { ...reading(score), takenAt: incoming.at };
    return incoming;
  });
  await store.receive!(snapshots[0].grades);
  let pending = diffBackgroundSnapshot(null, snapshots[0], history(), new Date(snapshots[0].at));
  for (const incoming of snapshots.slice(1)) pending = diffBackgroundSnapshot(pending.snapshot, incoming, pending.changes, new Date(incoming.at));
  await store.receiveBackground!(pending.snapshot.grades, pending.changes, pending.snapshot.status);
  const changes = parseChanges(window.localStorage.getItem(CHANGES_KEY)).entries.filter(row => row.kind === "grade");
  assert.deepEqual(changes.map(row => `${row.detail?.from}→${row.detail?.to}`).sort(), ["80/100→85/100", "85/100→90/100"]);
  assert.equal((await store.get())!.courses[0].items[0].earned, 90);
});

test("removing then restoring the same grade twice records both real regradings", async () => {
  const store = await openGradesStore();
  const scores = [null, 90, null, 90];
  for (const [minute, score] of scores.entries()) {
    const incoming = reading(90);
    incoming.takenAt = new Date(Date.parse(at) + minute * 60_000).toISOString();
    incoming.courses[0].items[0] = { ...incoming.courses[0].items[0], earned: score, possible: score === null ? null : 100 };
    await store.receive!(incoming);
    if (minute === 1) saveChanges(window.localStorage, markChangesRead(parseChanges(window.localStorage.getItem(CHANGES_KEY))));
  }
  const gradeChanges = parseChanges(window.localStorage.getItem(CHANGES_KEY)).entries.filter(row => row.kind === "grade");
  assert.equal(gradeChanges.length, 2);
  assert.equal(gradeChanges.filter(row => row.read).length, 1);
  assert.ok(gradeChanges.every(row => row.detail?.from === undefined && row.detail?.to === "90/100"));
});

test("a later source failure withholds ACK and a replay preserves saved history and read choices", async () => {
  const view = await mount();
  view.failMaterials(true);
  const incoming = offer(history([change("80-90", "80/100", "90/100")]));
  await view.send(incoming);
  assert.equal(posted.filter(message => message.kind === "ack").length, 0);
  const saved = parseChanges(window.localStorage.getItem(CHANGES_KEY));
  saved.entries[0].read = true;
  window.localStorage.setItem(CHANGES_KEY, JSON.stringify(saved));
  view.failMaterials(false);
  await view.send(incoming);
  assert.equal(posted.filter(message => message.kind === "ack").length, 1);
  const retried = parseChanges(window.localStorage.getItem(CHANGES_KEY));
  assert.equal(retried.entries.length, 1);
  assert.equal(retried.entries[0].read, true);
  await view.unmount();
});

test("an older background cache cannot roll back a newer manually saved grade or moved deadline", async () => {
  const newer = new Date(Date.parse(at) + 60_000).toISOString();
  const latestTask = { id: `huskyct-todo-_2_1:${newer}`, title: "Moved homework", sourceCourseId: "_1_1", course: "MATH 1131Q", start: newer, dateKey: null, end: null, allDay: false, location: null, kind: "assignment" };
  window.localStorage.setItem("huskypilot.subscriptions.v1", JSON.stringify({ version: 1, subscriptions: [{ id: "saved", name: null, courseId: null, importedAt: newer, events: [latestTask] }] }));
  const store = await openGradesStore();
  await store.put({ ...reading(99), takenAt: newer });
  const view = await mount();
  const incoming = offer();
  incoming.snapshot.tasks = JSON.parse(serialiseSyncPayload(buildSyncPayload({ feeds: [{ name: null, courseId: null, importedAt: at, events: [{ ...latestTask, id: `huskyct-todo-_2_1:${at}`, start: at, kind: "assignment" }] }], completedIds: [], courses: EMPTY_COURSE_BOOK, now: new Date(at) })));
  await view.send(incoming);
  assert.equal(JSON.parse(window.localStorage.getItem(GRADES_STORAGE_KEY)!).courses[0].items[0].earned, 99);
  const subscriptions = JSON.parse(window.localStorage.getItem("huskypilot.subscriptions.v1")!).subscriptions;
  assert.equal(subscriptions.length, 1);
  assert.equal(subscriptions[0].events[0].id, latestTask.id);
  assert.equal(posted.filter(message => message.kind === "ack").length, 1);
  await view.unmount();
});

test("real helper retention cannot roll a foreground deadline back, while a fresh partial read can move it", async () => {
  type RecordRow = { uid: string; title: string; course: string; courseId: string; start: string; observedAt?: string };
  type Basket = { todos: RecordRow[]; dueDates: RecordRow[] };
  type Helper = {
    emptyBasket(): Basket;
    rememberDueDates(basket: Basket, records: RecordRow[], now: Date): { basket: Basket };
    rememberTodos(basket: Basket, records: RecordRow[], now: Date): { basket: Basket };
    basketContents(basket: Basket): { records: RecordRow[] };
    syncPayload(records: RecordRow[], now: Date): SyncPayload;
  };
  const helperWindow = { location: { protocol: "chrome-extension:" }, __huskyctHelper: undefined as Helper | undefined,
    __bhcHelperRuntime: { headless: true, origin: "https://lms.uconn.edu", credentials: "include", storage: { getItem: () => null, setItem: () => {} } } };
  vm.runInNewContext(readFileSync(new URL("../tools/huskyct-helper/huskyct-helper.user.js", import.meta.url), "utf8"), { window: helperWindow, navigator: { language: "en" }, Date, URL, console });
  const helper = helperWindow.__huskyctHelper!;
  const times = [0, 60_000, 120_000, 180_000].map(offset => new Date(Date.parse(at) + offset));
  const record = { uid: "huskyct-todo-_2_1", title: "Homework", course: "MATH 1131Q", courseId: "_1_1", start: "2026-10-21T18:00:00.000Z" };
  let basket = helper.rememberDueDates(helper.emptyBasket(), [record], times[0]).basket;
  const collected = (now: Date) => {
    const incoming = offer();
    incoming.snapshot.at = now.toISOString();
    incoming.snapshot.tasks = JSON.parse(JSON.stringify({ ...helper.syncPayload(helper.basketContents(basket).records, now), doneByHuskyct: {}, reopened: [] }));
    return incoming.snapshot;
  };
  const baseline = diffBackgroundSnapshot(null, collected(times[0]), history(), times[0]);
  const corrected = { ...baseline.snapshot.tasks.feeds[0].events[0], start: "2026-10-21T20:00:00.000Z", observedAt: times[1].toISOString() };
  corrected.id = `${record.uid}:${corrected.start}`;
  window.localStorage.setItem("huskypilot.subscriptions.v1", JSON.stringify({ version: 1, subscriptions: [{ id: "saved", name: null, courseId: null, importedAt: times[1].toISOString(), events: [corrected] }] }));
  const view = await mount();
  const saved = () => JSON.parse(window.localStorage.getItem("huskypilot.subscriptions.v1")!).subscriptions[0].events;
  try {
    // Both APIs succeeded, but neither returned the submitted/past assignment.
    basket = helper.rememberDueDates(basket, [], times[2]).basket;
    basket = helper.rememberTodos(basket, [], times[2]).basket;
    const retained = diffBackgroundSnapshot(baseline.snapshot, collected(times[2]), baseline.changes, times[2]);
    assert.equal(retained.snapshot.tasks.feeds[0].events[0].observedAt, times[0].toISOString());
    await view.send({ ...offer(), snapshot: retained.snapshot, changes: retained.changes });
    assert.equal(saved()[0].start, corrected.start);
    assert.equal(posted.filter(message => message.kind === "ack").length, 1);

    // Calendar genuinely sees a new time; a failing ToDo API must not hide that evidence.
    basket = helper.rememberDueDates(basket, [{ ...record, start: "2026-10-23T22:00:00.000Z" }], times[3]).basket;
    const partial = collected(times[3]);
    partial.status.todo = false;
    const fresh = diffBackgroundSnapshot(retained.snapshot, partial, retained.changes, times[3]);
    await view.send({ ...offer(), snapshot: fresh.snapshot, changes: fresh.changes });
    assert.equal(saved()[0].start, "2026-10-23T22:00:00.000Z");
    assert.equal(saved()[0].observedAt, times[3].toISOString());
    assert.equal(posted.filter(message => message.kind === "ack").length, 2);
  } finally { await view.unmount(); }
});

test("a refused history save rolls back grades and withholds acknowledgement", async () => {
  const store = await openGradesStore();
  await store.put(reading(80));
  const before = window.localStorage.getItem(GRADES_STORAGE_KEY);
  const view = await mount();
  const storage = window.localStorage;
  const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
  Object.defineProperty(window, "localStorage", { configurable: true, value: {
    getItem: storage.getItem.bind(storage), removeItem: storage.removeItem.bind(storage),
    setItem(key: string, value: string) { if (key === CHANGES_KEY) throw new Error("full"); storage.setItem(key, value); },
  } });
  try {
    await view.send(offer(history([change("80-90", "80/100", "90/100")])));
    assert.equal(storage.getItem(GRADES_STORAGE_KEY), before);
    assert.equal(posted.filter(message => message.kind === "ack").length, 0);
  } finally {
    if (descriptor) Object.defineProperty(window, "localStorage", descriptor);
    else Reflect.deleteProperty(window, "localStorage");
    await view.unmount();
  }
});

test("old or unchanged background grades keep the page's unseen score badges", async () => {
  const store = await openGradesStore();
  await store.put(reading(80));
  const newer = new Date(Date.parse(at) + 60_000).toISOString();
  await store.receive!({ ...reading(99), takenAt: newer });
  const unseen = (await store.get())!.changes;
  assert.ok(unseen?.length);
  await store.receiveBackground!(reading(80), history());
  assert.deepEqual((await store.get())!.changes, unseen);
  await store.receiveBackground!({ ...reading(99), takenAt: newer }, history());
  assert.deepEqual((await store.get())!.changes, unseen);
  await store.receiveBackground!({ ...reading(80), takenAt: new Date(Date.parse(at) + 120_000).toISOString() }, history(), {
    dueDates: true, todo: true, courses: [{ id: "_1_1", code: "MATH 1131Q", announcements: false, grades: false, files: false }],
  });
  assert.equal((await store.get())!.courses[0].items[0].earned, 99);
  assert.deepEqual((await store.get())!.changes, unseen);
});

test("partial runs cannot disguise an old cached announcement or deadline as a fresh source", async () => {
  const newer = new Date(Date.parse(at) + 60_000).toISOString();
  const latestTask = { id: `huskyct-todo-_2_1:${newer}`, title: "Moved homework", sourceCourseId: "_1_1", course: "MATH 1131Q", start: newer, dateKey: null, end: null, allDay: false, location: null, kind: "assignment" };
  window.localStorage.setItem("huskypilot.subscriptions.v1", JSON.stringify({ version: 1, subscriptions: [{ id: "saved", name: null, courseId: null, importedAt: newer, events: [latestTask] }] }));
  const announcement = { id: "one", sourceId: "_2_1", sourceCourseId: "_1_1", courseId: null, courseCode: "MATH 1131Q", title: "Homework", body: "Newest body", posted: at, announced: newer };
  window.localStorage.setItem("huskypilot.announcements.v1", JSON.stringify({ version: 1, announcements: [announcement] }));
  const view = await mount();
  const incoming = offer();
  const disguisedAt = new Date(Date.parse(at) + 120_000).toISOString();
  incoming.snapshot.tasks = JSON.parse(serialiseSyncPayload(buildSyncPayload({ feeds: [{ name: null, courseId: null, importedAt: disguisedAt, events: [{ ...latestTask, id: `huskyct-todo-_2_1:${at}`, start: at, kind: "assignment" }] }], completedIds: [], courses: EMPTY_COURSE_BOOK, announcements: [{ ...announcement, body: "Old cached body", announced: at }], now: new Date(disguisedAt) })));
  incoming.snapshot.status.todo = false;
  await view.send(incoming);
  assert.equal(JSON.parse(window.localStorage.getItem("huskypilot.subscriptions.v1")!).subscriptions[0].events[0].id, latestTask.id);
  assert.equal(JSON.parse(window.localStorage.getItem("huskypilot.announcements.v1")!).announcements[0].body, "Newest body");
  assert.equal(posted.filter(message => message.kind === "ack").length, 1);
  await view.unmount();
});

test("an old cached report cannot roll a newer source read status back", async () => {
  const view = await mount();
  const incoming = offer();
  const future = new Date(Date.parse(at) + 60_000).toISOString();
  incoming.snapshot.tasks.exportedAt = future;
  await view.send(incoming);
  assert.equal(JSON.parse(window.localStorage.getItem("huskypilot.syncStatus.v1")!).lastSync, future);
  await view.send(offer());
  assert.equal(JSON.parse(window.localStorage.getItem("huskypilot.syncStatus.v1")!).lastSync, future);
  await view.unmount();
});

test("only a listed syllabus is delivered and acknowledged with the background directory", async () => {
  const view = await mount();
  try {
    const key = "https://lms.uconn.edu/bbcswebdav/syllabus";
    const base = offer();
    const course = { id: "_1_1", code: "MATH 1131Q", files: [{ key, title: "Syllabus.pdf", path: [] }], links: [], tools: [] };
    const snapshot = { ...base.snapshot, materials: { ...base.snapshot.materials, courses: [course] } };
    const file = { key, type: "application/pdf", data: btoa("course outline") };
    await view.send({ ...base, snapshot, syllabi: [{ ...file, key: key + "other" }] });
    assert.ok(!posted.some((message) => message.kind === "ack"));
    await view.send({ ...base, snapshot, syllabi: [file] });
    assert.equal(await (await view.materials.getFile(key))?.blob.text(), "course outline");
    assert.equal(posted.filter((message) => message.kind === "ack").length, 1);
  } finally { await view.unmount(); }
});
