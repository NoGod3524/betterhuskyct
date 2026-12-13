import assert from "node:assert/strict";
import { test } from "node:test";
import { createBackgroundSync, BACKGROUND_KEY, BACKGROUND_PROTOCOL, BACKGROUND_ALARM } from "../tools/extension/background-sync.js";
import { diffBackgroundSnapshot } from "../tools/extension/background-diff.js";
import { recordGradeChanges, recordSyncChanges } from "../src/lib/change-producers.ts";
import { mergeSyncPayload } from "../src/lib/sync-merge.ts";
import { EMPTY_COURSE_BOOK } from "../src/lib/courses.ts";
import { recordMaterialChanges } from "../src/lib/materials-changes.ts";
import type { SyncPayload } from "../src/lib/sync.ts";
import type { GradesSnapshot } from "../src/lib/grades.ts";
import type { CalendarTask } from "../src/lib/calendar-types.ts";
import { computeAnnouncementId, isAnnouncement } from "../src/lib/announcements.ts";

const NOW = new Date("2026-10-18T12:00:00.000Z");
const empty = () => ({ version: 1 as const, entries: [], baselines: [] });
const task = (id = "_1_1", start = "2026-10-20T12:00:00.000Z"): CalendarTask & { sourceCourseId?: string } => ({ id: `huskyct-todo-${id}:${start}`, title: "Homework", course: "MATH 1131Q",
  start, dateKey: start.slice(0, 10), end: null, allDay: false, kind: "assignment", location: null, observedAt: NOW.toISOString() });
const announcement = (sourceId = "a", body = "Old text") => ({ id: computeAnnouncementId({ sourceId, sourceCourseId: "_10_1", courseCode: "MATH 1131Q", title: "Announcement " + sourceId, posted: NOW.toISOString() }), sourceId, sourceCourseId: "_10_1", courseId: null, courseCode: "MATH 1131Q",
  title: "Announcement " + sourceId, body, posted: NOW.toISOString(), announced: NOW.toISOString() });
function snapshot(revision = "one") {
  return { version: 1, revision, at: NOW.toISOString(), tasks: { version: 1, exportedAt: NOW.toISOString(),
    feeds: [{ name: "HuskyCT to-do", courseId: null, importedAt: NOW.toISOString(), events: [task()] }], completedIds: [],
    courses: { version: 1, courses: [], assignments: {} }, announcements: [announcement()], doneByHuskyct: {}, reopened: [], courseColors: {},
  }, grades: { version: 1, term: "Fall 2026", takenAt: NOW.toISOString(), courses: [{ id: "_10_1", code: "MATH 1131Q",
    items: [{ id: "_1_1", title: "Homework", status: null, earned: 80, possible: 100, label: null }] }] },
  materials: { version: 1 as const, term: "Fall 2026", updatedAt: NOW.toISOString(), courses: [{ id: "_10_1", code: "MATH 1131Q",
    files: [{ key: "folder:old.pdf", title: "Old.pdf", path: [] }], links: [], tools: [] }] },
  status: { dueDates: true, todo: true, courses: [{ id: "_10_1", code: "MATH 1131Q", announcements: true, grades: true, files: true }] } };
}
const sender = (id = 1, origin = "https://betterhuskyct.vercel.app") => ({ id: "test-extension", url: origin + "/changes", tab: { id }, frameId: 0 });
const popup = { id: "test-extension", url: "chrome-extension://test-extension/popup.html" };
const message = (kind: string, extra = {}) => ({ protocol: BACKGROUND_PROTOCOL, target: "worker", kind, ...extra });
function event() {
  const listeners: Array<(...args: unknown[]) => void> = [];
  return { addListener: (run: (...args: unknown[]) => void) => listeners.push(run), fire: (...args: unknown[]) => listeners.forEach((run) => run(...args)) };
}
function fixture(fetcher?: typeof fetch) {
  const data: Record<string, unknown> = {}, alarms = new Map(), notices: Array<{ id: string; options: { title: string; message: string } }> = [];
  const opened: Array<{ url: string }> = [], broadcasts: unknown[] = [], queries: unknown[] = [];
  let at = +NOW, sequence = 0, reads = 0, document = false, permission = false;
  let response: () => unknown = () => ({ ok: true, snapshot: snapshot() });
  const api = {
    storage: { local: {
      get: async (key: string | null) => structuredClone(key === null ? data : { [key]: data[key] }),
      set: async (values: Record<string, unknown>) => { Object.assign(data, structuredClone(values)); },
      setAccessLevel: async (value: { accessLevel: string }) => { assert.equal(value.accessLevel, "TRUSTED_CONTEXTS"); },
    }, onChanged: event() },
    runtime: { id: "test-extension", getURL: (path: string) => "chrome-extension://test-extension/" + path,
      sendMessage: async () => { reads++; return response(); }, onStartup: event(), onInstalled: event() },
    offscreen: { hasDocument: async () => document, createDocument: async () => { document = true; }, closeDocument: async () => { document = false; } },
    alarms: { create: async (name: string, value: unknown) => { alarms.set(name, value); }, get: async (name: string) => alarms.get(name), clear: async (name: string) => alarms.delete(name), onAlarm: event() },
    permissions: { contains: async () => permission },
    notifications: { create: async (id: string, options: { title: string; message: string }) => { notices.push({ id, options }); }, onClicked: event() },
    tabs: { create: async (value: { url: string }) => { opened.push(value); }, query: async (value: unknown) => { queries.push(value); return [{ id: 1 }]; },
      sendMessage: async (...values: unknown[]) => { broadcasts.push(values); }, onUpdated: event(), onRemoved: event() },
  };
  const manager = createBackgroundSync(api, { fetcher, now: () => new Date(at), uuid: () => "id-" + ++sequence, timeoutMs: 1000, language: "en" });
  return { api, manager, data, alarms, notices, opened, broadcasts, queries, reads: () => reads,
    state: () => JSON.parse(JSON.stringify(data[BACKGROUND_KEY])), response: (next: () => unknown) => { response = next; },
    time: (value: number) => { at = value; }, permission: (value: boolean) => { permission = value; } };
}

const DEADLINE = "betterhuskyct-deadline";
const hour = 3_600_000;
const deadlineSettings = (deadlineHours: number) => message("settings", { settings: { notifications: true, deadlineHours } });

test("deadline alarms are opt-in, follow reschedules and survive startup without a page or another fetch", async () => {
  const f = fixture();
  f.manager.install();
  f.permission(true);
  const first = snapshot();
  first.grades.courses = [];
  f.response(() => ({ ok: true, snapshot: first }));
  await f.manager.run();
  await f.manager.handle(message("settings", { settings: { notifications: true } }), popup);
  assert.equal(f.alarms.has(DEADLINE), false);
  await f.manager.handle(deadlineSettings(24), popup);
  assert.deepEqual(f.alarms.get(DEADLINE), { when: +NOW + 24 * hour });
  await f.manager.handle(deadlineSettings(2), sender());
  assert.deepEqual(f.alarms.get(DEADLINE), { when: +NOW + 46 * hour });
  f.alarms.clear();
  f.time(+NOW + 47 * hour);
  f.api.runtime.onStartup.fire();
  f.api.alarms.onAlarm.fire({ name: DEADLINE });
  await f.manager.handle(message("status"), popup);
  assert.equal(f.reads(), 1);
  assert.equal(f.notices.length, 1);
  assert.equal(f.notices[0].id, DEADLINE);
  f.api.notifications.onClicked.fire(DEADLINE);
  assert.equal(f.opened.at(-1)?.url, "https://betterhuskyct.vercel.app/tasks");
  const next = snapshot("two");
  next.grades.courses = [];
  next.tasks.feeds[0].events = [task("_1_1", new Date(+NOW + 52 * hour).toISOString())];
  f.response(() => ({ ok: true, snapshot: next }));
  await f.manager.run();
  assert.deepEqual(f.alarms.get(DEADLINE), { when: +NOW + 50 * hour });
  f.time(+NOW + 50 * hour);
  const restarted = createBackgroundSync(f.api, { now: () => new Date(+NOW + 50 * hour) });
  restarted.install();
  await restarted.handle(message("status"), popup);
  assert.equal(f.notices.filter((entry) => entry.id === DEADLINE).length, 2);
  assert.equal(f.alarms.has(DEADLINE), false);
});

test("deadline choices and the master switch cancel local alarms, and expired work stays silent", async () => {
  const f = fixture();
  f.manager.install();
  assert.equal((await f.manager.handle(deadlineSettings(24), popup)).ok, false);
  f.permission(true);
  const first = snapshot();
  first.grades.courses = [];
  f.response(() => ({ ok: true, snapshot: first }));
  await f.manager.run();
  await f.manager.handle(deadlineSettings(2), popup);
  assert.ok(f.alarms.has(DEADLINE));
  await f.manager.handle(deadlineSettings(0), popup);
  assert.ok(!f.alarms.has(DEADLINE));
  assert.equal((await f.manager.handle(deadlineSettings(6), popup)).ok, false);
  await f.manager.handle(deadlineSettings(24), popup);
  await f.manager.handle(message("settings", { settings: { notifications: false } }), popup);
  assert.ok(!f.alarms.has(DEADLINE));
  f.time(+NOW + 47 * hour);
  f.api.alarms.onAlarm.fire({ name: DEADLINE });
  await f.manager.handle(message("status"), popup);
  f.time(+NOW + 49 * hour);
  await f.manager.handle(deadlineSettings(24), popup);
  assert.equal(f.notices.length, 0);
});

test("a local completion, hidden task or archive cancels a cached deadline, and only the app can supply it", async () => {
  const f = fixture();
  f.permission(true);
  const first = snapshot();
  first.grades.courses = [];
  first.tasks.feeds[0].events[0].sourceCourseId = "_10_1";
  Object.assign(first.tasks, { courseTerms: { _10_1: "1268" } });
  f.response(() => ({ ok: true, snapshot: first }));
  await f.manager.run();
  await f.manager.handle(deadlineSettings(24), popup);
  const hidden = message("reminder-state", { view: { rows: [{ uid: "huskyct-todo-_1_1", due: +NOW + 48 * hour, blocked: true }], archived: [] } });
  assert.equal((await f.manager.handle(hidden, sender(2, "https://lms.uconn.edu"))).ok, false);
  assert.ok(f.alarms.has(DEADLINE));
  assert.equal((await f.manager.handle(hidden, sender())).ok, true);
  assert.ok(!f.alarms.has(DEADLINE));
  await f.manager.handle(message("reminder-state", { view: { rows: [], archived: ["_10_1"] } }), sender());
  assert.ok(!f.alarms.has(DEADLINE));
  await f.manager.handle(message("reminder-state", { view: { rows: [], archived: [], archivedTerms: ["1268"] } }), sender());
  assert.ok(!f.alarms.has(DEADLINE), "a new course in an archived term stays hidden even before app delivery");
  await f.manager.handle(message("reminder-state", { view: { rows: [], archived: [] } }), sender());
  assert.ok(f.alarms.has(DEADLINE));
});

test("gradebook completions and submitted tasks stay silent while a reopened task can remind again", async () => {
  const f = fixture();
  f.permission(true);
  const reading = snapshot();
  const second = task("_2_1");
  second.title = "Lab";
  reading.tasks.feeds[0].events.push(second);
  reading.tasks.doneByHuskyct = { [second.id]: "submitted" };
  f.response(() => ({ ok: true, snapshot: reading }));
  await f.manager.run();
  await f.manager.handle(deadlineSettings(24), popup);
  assert.equal(f.alarms.has(DEADLINE), false);
  const view = { rows: [{ uid: "huskyct-todo-_1_1", due: +NOW + 48 * hour, reopened: true }], archived: [] };
  await f.manager.handle(message("reminder-state", { view }), sender());
  assert.equal(f.alarms.get(DEADLINE).when, +NOW + 24 * hour);
});

test("a failed reminder retries without a network read and persists receipts across new worker instances", async () => {
  const f = fixture();
  f.permission(true);
  const deliver = f.api.notifications.create;
  f.api.notifications.create = async () => { throw new Error("system unavailable"); };
  await f.manager.handle(message("settings", { settings: { enabled: false, locale: "zh-CN" } }), popup);
  await f.manager.handle(deadlineSettings(2), popup);
  const view = { rows: [{ uid: "a", due: +NOW + hour }, { uid: "b", due: +NOW + 2 * hour }], archived: [] };
  await f.manager.handle(message("reminder-state", { view }), sender());
  assert.deepEqual(f.state().receipts, []);
  assert.equal(f.alarms.get(DEADLINE).when, +NOW + 60_000);
  f.api.notifications.create = deliver;
  const restart = async () => {
    const manager = createBackgroundSync(f.api, { now: () => new Date(+NOW + 60_000) });
    manager.install();
    await manager.handle(message("status"), popup);
  };
  await restart();
  await restart();
  assert.equal(f.notices.length, 1);
  assert.match(f.notices[0].options.message, /2 项任务/);
  assert.equal(f.state().receipts.length, 2);
  assert.equal(f.reads(), 0);
});

test("a revoked permission prevents a scheduled notification while login expiry only pauses network requests", async () => {
  const f = fixture();
  f.manager.install();
  f.permission(true);
  await f.manager.handle(deadlineSettings(24), popup);
  const view = { rows: [{ uid: "a", due: +NOW + 48 * hour }], archived: [] };
  await f.manager.handle(message("reminder-state", { view }), sender());
  f.response(() => ({ ok: false, reason: "signedout" }));
  await f.manager.run();
  assert.equal(f.alarms.has(BACKGROUND_ALARM), false);
  assert.ok(f.alarms.has(DEADLINE));
  f.time(+NOW + 25 * hour);
  f.permission(false);
  f.api.alarms.onAlarm.fire({ name: DEADLINE });
  await f.manager.handle(message("status"), popup);
  assert.equal(f.notices.filter((n) => n.id === DEADLINE).length, 0);
  assert.equal(f.alarms.has(DEADLINE), false);
});

test("background starts on and notifications off; manual reads establish a silent baseline", async () => {
  const f = fixture();
  const state = await f.manager.handle(message("status"), popup);
  assert.equal(state.settings.enabled, true); assert.equal(state.settings.notifications, false);
  assert.equal(f.reads(), 0); assert.equal(f.alarms.size, 0);
  assert.deepEqual(await f.manager.run(), { ok: true });
  assert.equal(f.state().pendingChanges.entries.length, 0); assert.equal(f.notices.length, 0);
  assert.equal(f.state().snapshot.revision, "one");
  assert.deepEqual(f.queries, [{ url: ["https://betterhuskyct.vercel.app/*"] }]);
  const signal = f.broadcasts[0] as [number, { kind: string; target: string; snapshot?: unknown }];
  assert.equal(signal[1].kind, "available"); assert.equal(signal[1].target, "relay"); assert.equal(signal[1].snapshot, undefined);
});

test("installation schedules an unset background check in one minute and worker wakes retain its deadline", async () => {
  for (const saved of [undefined, { version: 1, settings: { locale: "zh-CN" } }]) {
    const f = fixture();
    if (saved) f.data[BACKGROUND_KEY] = saved;
    f.manager.install(); f.api.runtime.onInstalled.fire({ reason: "install" });
    const state = await f.manager.handle(message("status"), popup);
    assert.equal(state.settings.enabled, true); assert.equal(state.settings.notifications, false);
    assert.deepEqual(f.alarms.get(BACKGROUND_ALARM), { when: +NOW + 60_000, periodInMinutes: 360 });
    assert.equal(f.reads(), 0, "installation read HuskyCT before the scheduled check");

    f.time(+NOW + 30_000); f.api.runtime.onStartup.fire();
    await f.manager.handle(message("status"), popup);
    const restarted = createBackgroundSync(f.api, { now: () => new Date(+NOW + 30_000) });
    restarted.install(); await restarted.handle(message("status"), popup);
    assert.equal(f.alarms.get(BACKGROUND_ALARM).when, +NOW + 60_000, "a worker wake postponed the first check");
  }
});

test("large single downloads use bounded chunks addressed to the requesting document", async () => {
  const size = 2 * 1024 * 1024 + 17;
  const f = fixture(async () => new Response(new Uint8Array(size)));
  const data = snapshot();
  data.materials.courses[0].files.push(lecture);
  f.response(() => ({ ok: true, snapshot: data }));
  await f.manager.run();
  let received = 0;
  const manager = createBackgroundSync({ ...f.api, tabs: { ...f.api.tabs,
    sendMessage: async (id: number, chunk: { data: string; requestId: string }, target: { documentId: string }) => {
      assert.equal(id, 9);
      assert.equal(target.documentId, "document");
      assert.equal(chunk.requestId, "one");
      assert.ok(chunk.data.length <= 1024 * 1024);
      received += atob(chunk.data).length;
      return { ok: true };
    },
  } }, { fetcher: async () => new Response(new Uint8Array(size)) });
  const reply = await manager.handle(message("material", { key: lecture.key, requestId: "one" }), { ...sender(9), documentId: "document" });
  assert.equal(reply.ok, true);
  assert.ok(received > 0);
  assert.equal(received + atob(reply.file.data).length, size);
});

test("the first installed alarm reads once without enabling notifications, then retains the six-hour schedule", async () => {
  const f = fixture(); f.manager.install();
  await f.manager.handle(message("status"), popup);
  f.time(+NOW + 60_000); f.api.alarms.onAlarm.fire({ name: BACKGROUND_ALARM });
  assert.deepEqual(await f.manager.run("alarm"), { ok: true });
  assert.equal(f.reads(), 1); assert.equal(f.notices.length, 0);
  assert.equal(f.state().settings.enabled, true); assert.equal(f.state().settings.notifications, false);
  // Chrome advances periodic alarms itself; if it loses one, restore from the last attempt.
  f.alarms.clear(); f.time(+NOW + 120_000);
  const restarted = createBackgroundSync(f.api, { now: () => new Date(+NOW + 120_000) });
  restarted.install(); await restarted.handle(message("status"), popup);
  assert.deepEqual(f.alarms.get(BACKGROUND_ALARM), { when: +NOW + 60_000 + 360 * 60_000, periodInMinutes: 360 });
  assert.equal(f.reads(), 1);
});

test("an existing or newly saved off choice survives install, unrelated settings and worker restart", async () => {
  for (const savedOff of [false, true]) {
    const f = fixture();
    if (savedOff) f.data[BACKGROUND_KEY] = { version: 1, settings: { enabled: false } };
    f.manager.install(); f.api.runtime.onInstalled.fire({ reason: "update" });
    await f.manager.handle(message("status"), popup);
    if (savedOff) assert.equal(f.alarms.size, 0);
    else await f.manager.handle(message("settings", { settings: { enabled: false } }), popup);
    const state = await f.manager.handle(message("settings", { settings: { locale: "zh-CN" } }), popup);
    assert.equal(state.settings.enabled, false); assert.equal(state.settings.notifications, false);
    f.api.runtime.onStartup.fire(); await f.manager.handle(message("status"), popup);
    const restarted = createBackgroundSync(f.api, { now: () => new Date(+NOW) }); restarted.install();
    assert.equal((await restarted.handle(message("status"), popup)).settings.enabled, false);
    assert.deepEqual(await restarted.run("alarm"), { ok: false, reason: "paused" });
    assert.equal(f.alarms.size, 0); assert.equal(f.reads(), 0);
    assert.deepEqual(await restarted.handle(message("run-now"), popup), { ok: true });
    await restarted.run();
    assert.equal(f.reads(), 1); assert.equal(f.state().settings.enabled, false);
    assert.equal(f.alarms.size, 0, "a manual check re-enabled the saved off choice");
  }
});

test("real helper announcement candidates without ids are normalized before caching or diffing", async () => {
  const f = fixture(), wire = snapshot();
  wire.tasks.announcements = [announcement("a"), announcement("b")].map((item) => {
    const candidate = { ...item };
    Reflect.deleteProperty(candidate, "id"); Reflect.deleteProperty(candidate, "courseId");
    return candidate;
  });
  f.response(() => ({ ok: true, snapshot: wire })); await f.manager.run();
  const entries = f.state().snapshot.tasks.announcements;
  assert.equal(entries.length, 2); assert.ok(entries.every(isAnnouncement));
  assert.equal(new Set(entries.map((item: { id: string }) => item.id)).size, 2);
});

test("HuskyCT and iframes cannot claim cache, while GM access only exposes gm-prefixed storage", async () => {
  const f = fixture(); await f.manager.run();
  const huskyct = sender(2, "https://lms.uconn.edu");
  assert.deepEqual(await f.manager.handle(message("claim"), huskyct), { ok: false, reason: "forbidden" });
  assert.deepEqual(await f.manager.handle(message("claim"), { ...sender(), frameId: 1 }), { ok: false, reason: "forbidden" });
  assert.deepEqual(await f.manager.handle(message("gm-write", { key: BACKGROUND_KEY, value: "bad" }), huskyct), { ok: false, reason: "invalid" });
  assert.deepEqual(await f.manager.handle(message("gm-write", { key: "gm:setting", value: 7 }), huskyct), { ok: true });
  assert.deepEqual(await f.manager.handle(message("gm-read"), huskyct), { ok: true, values: { setting: 7 } });
  assert.equal(f.state().snapshot.revision, "one");
});

test("a run is single-flight, disabling it cancels its result, and failures retain successful cache", async () => {
  const f = fixture(); await f.manager.run();
  f.response(() => ({ ok: false, reason: "failed" })); await f.manager.run();
  assert.equal(f.state().snapshot.revision, "one");
  let release!: (value: unknown) => void, entered!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  f.response(() => { entered(); return new Promise((resolve) => { release = resolve; }); });
  const a = f.manager.run(), b = f.manager.run(); assert.equal(a, b); await started;
  await f.manager.handle(message("settings", { settings: { enabled: false } }), popup);
  release({ ok: true, snapshot: snapshot("ignored") });
  assert.deepEqual(await a, { ok: false, reason: "cancelled" }); assert.equal(f.state().snapshot.revision, "one");
});

test("401 pauses alarms, a manual retry can resume, and the login notification appears once", async () => {
  const f = fixture(); f.permission(true);
  await f.manager.handle(message("settings", { settings: { enabled: true, notifications: true, locale: "zh-CN" } }), popup);
  await f.manager.run(); assert.equal(f.alarms.has(BACKGROUND_ALARM), true);
  f.response(() => ({ ok: false, reason: "signedout" }));
  await f.manager.run(); await f.manager.run();
  assert.equal(f.state().needsLogin, true); assert.equal(f.alarms.size, 0);
  assert.equal(f.notices.length, 1); assert.ok(f.notices[0].options.title.includes("登录"));
  const count = f.reads(); assert.deepEqual(await f.manager.run("alarm"), { ok: false, reason: "paused" }); assert.equal(f.reads(), count);
  f.response(() => ({ ok: true, snapshot: snapshot("resumed") })); await f.manager.run();
  assert.equal(f.state().needsLogin, false); assert.equal(f.alarms.has(BACKGROUND_ALARM), true);
});

test("notification permission is optional and selected kinds aggregate once per actual changed reading", async () => {
  const f = fixture();
  assert.deepEqual(await f.manager.handle(message("settings", { settings: { notifications: true } }), popup), { ok: false, reason: "permission" });
  f.permission(true); await f.manager.handle(message("settings", { settings: { notifications: true, kinds: { "announcement-new": false } } }), popup);
  await f.manager.run(); const next = snapshot("two"); next.grades.courses[0].items[0].earned = 90; next.tasks.announcements.push(announcement("b"));
  f.response(() => ({ ok: true, snapshot: next })); await f.manager.run(); await f.manager.run();
  assert.equal(f.notices.length, 1); assert.ok(f.notices[0].options.title.startsWith("1 "));
  assert.ok(f.notices[0].options.message.includes("Homework"));
});

test("turning off while notification permission is pending cancels the late notification", async () => {
  const f = fixture(); f.permission(true); await f.manager.run();
  await f.manager.handle(message("settings", { settings: { notifications: true } }), popup);
  const next = snapshot("two"); next.grades.courses[0].items[0].earned = 90;
  f.response(() => ({ ok: true, snapshot: next }));
  let entered!: () => void, release!: (value: boolean) => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  f.api.permissions.contains = () => { entered(); return new Promise<boolean>((resolve) => { release = resolve; }); };
  const running = f.manager.run(); await started;
  await f.manager.handle(message("settings", { settings: { enabled: false, notifications: false } }), popup);
  release(true); await running;
  assert.equal(f.notices.length, 0);
});

test("leases survive retry and acknowledge only their captured pending IDs", async () => {
  const f = fixture(); await f.manager.run();
  const second = snapshot("two"); second.tasks.announcements.push(announcement("b"));
  f.response(() => ({ ok: true, snapshot: second })); await f.manager.run();
  const claim = await f.manager.handle(message("claim"), sender());
  assert.equal(claim.snapshot.revision, "two");
  assert.equal((await f.manager.handle(message("claim"), sender())).leaseId, claim.leaseId);
  assert.deepEqual(await f.manager.handle(message("claim"), sender(2)), { ok: false, reason: "leased" });
  const third = snapshot("three"); third.tasks.announcements.push(announcement("b"), announcement("c"));
  f.response(() => ({ ok: true, snapshot: third })); await f.manager.run();
  assert.deepEqual(await f.manager.handle(message("ack", { leaseId: claim.leaseId, revision: "wrong" }), sender()), { ok: false, reason: "invalid-lease" });
  assert.deepEqual(await f.manager.handle(message("ack", { leaseId: claim.leaseId, revision: "two" }), sender()), { ok: true });
  assert.equal(f.state().pendingChanges.entries.length, 1); assert.equal(f.state().pendingChanges.entries[0].title, "Announcement c");
  assert.equal((await f.manager.handle(message("claim"), sender(2))).snapshot.revision, "three");
});

test("expired or closed-tab leases can retry without losing cache", async () => {
  const f = fixture(); await f.manager.run();
  const first = await f.manager.handle(message("claim"), sender());
  f.time(+NOW + 61_000);
  const retry = await f.manager.handle(message("claim"), sender(2));
  assert.notEqual(first.leaseId, retry.leaseId); assert.equal(retry.snapshot.revision, "one");
  assert.equal((await f.manager.handle(message("status"), popup)).pending, 0);
});

test("worker restarts preserve an existing alarm and a lost overdue alarm is restored soon", async () => {
  const f = fixture(); await f.manager.handle(message("settings", { settings: { enabled: true } }), popup); await f.manager.run();
  const initial = f.alarms.get(BACKGROUND_ALARM);
  f.time(+NOW + 60 * 60_000);
  const restarted = createBackgroundSync(f.api, { now: () => new Date(+NOW + 60 * 60_000), uuid: () => "restart" });
  restarted.install(); await restarted.handle(message("status"), popup);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(f.alarms.get(BACKGROUND_ALARM), initial, "opening a popup postponed the six-hour alarm");
  f.alarms.clear(); f.time(+NOW + 7 * 60 * 60_000);
  const late = createBackgroundSync(f.api, { now: () => new Date(+NOW + 7 * 60 * 60_000), uuid: () => "late" });
  late.install(); await late.handle(message("status"), popup);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(f.alarms.get(BACKGROUND_ALARM).when, +NOW + 7 * 60 * 60_000 + 60_000);
});

test("an old disabled schedule cannot clear a newer enabled alarm", async () => {
  const f = fixture();
  f.data[BACKGROUND_KEY] = { version: 1, settings: { enabled: false } };
  let entered!: () => void, release!: () => void, calls = 0;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const clear = f.api.alarms.clear;
  f.api.alarms.clear = async (name) => { if (++calls === 1) { entered(); await gate; } return clear(name); };
  f.manager.install(); await started;
  let settingsSaved = false;
  const enabling = f.manager.handle(message("settings", { settings: { enabled: true } }), popup).then((value) => { settingsSaved = true; return value; });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(settingsSaved, false, "the old alarm operation ran outside the state queue");
  release(); await enabling; await f.manager.run();
  assert.equal(f.alarms.has(BACKGROUND_ALARM), true);
});

test("opening HuskyCT checks a paused session once, and GM broadcasts never include the private cache", async () => {
  const f = fixture(); f.manager.install();
  await f.manager.handle(message("settings", { settings: { enabled: true } }), popup); await f.manager.run();
  f.response(() => ({ ok: false, reason: "signedout" })); await f.manager.run();
  let entered!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  f.response(() => { entered(); return { ok: true, snapshot: snapshot("resumed") }; });
  f.api.tabs.onUpdated.fire(1, { status: "complete" }, { url: "https://lms.uconn.edu/ultra" });
  await started; await f.manager.run();
  assert.equal(f.state().needsLogin, false);
  f.broadcasts.length = 0;
  f.api.storage.onChanged.fire({ [BACKGROUND_KEY]: { newValue: { private: "cache" } }, "gm:choice": { newValue: true } }, "local");
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(f.broadcasts.length, 1);
  const broadcast = f.broadcasts[0] as [number, { kind: string; key: string; value: unknown }];
  assert.equal(broadcast[1].kind, "gm-changed"); assert.equal(broadcast[1].key, "choice"); assert.equal(broadcast[1].value, true);
  f.api.notifications.onClicked.fire("betterhuskyct-login"); f.api.notifications.onClicked.fire("betterhuskyct-changes");
  assert.deepEqual(f.opened.map((tab) => tab.url), ["https://lms.uconn.edu/", "https://betterhuskyct.vercel.app/changes"]);
});

test("background diff uses the app's task, announcement, grade and file event IDs", () => {
  const old = snapshot(), incoming = snapshot("two");
  incoming.tasks.exportedAt = "2026-10-18T13:00:00.000Z"; incoming.grades.takenAt = incoming.tasks.exportedAt;
  incoming.tasks.feeds[0].events = [task("_1_1", "2026-10-22T12:00:00.000Z"), task("_2_1")];
  incoming.tasks.announcements = [announcement("a", "Edited text"), announcement("b")];
  incoming.grades.courses[0].items[0].earned = 90;
  incoming.materials.courses[0].files.push({ key: "folder:new.pdf", title: "New.pdf", path: [] });
  const before = { subscriptions: [{ id: "local", name: null, courseId: null, importedAt: old.at, events: old.tasks.feeds[0].events }],
    announcements: old.tasks.announcements, courses: EMPTY_COURSE_BOOK, completedIds: new Set<string>(), doneByHuskyct: new Map() };
  const wire = incoming.tasks as SyncPayload;
  const app = recordSyncChanges(empty(), before, mergeSyncPayload(before, wire), wire, NOW);
  const grades = recordGradeChanges(empty(), old.grades as GradesSnapshot, incoming.grades as GradesSnapshot, NOW);
  const files = recordMaterialChanges(old.materials, incoming.materials, null, NOW).pending;
  const actual = diffBackgroundSnapshot(old, incoming, empty(), NOW);
  assert.deepEqual(new Set(actual.changes.entries.map((item: { id: string }) => item.id)), new Set([...app.entries, ...grades.entries, ...files].map((item) => item.id)));
  assert.equal(diffBackgroundSnapshot(actual.snapshot, incoming, actual.changes, NOW).added.length, 0);
});

test("new source courses get silent baselines even when course codes match; failed parts keep old success", () => {
  const old = snapshot(), incoming = snapshot("two");
  incoming.tasks.feeds[0].events = [
    { ...task("_2_1"), sourceCourseId: "_20_1" }, { ...task("_3_1"), sourceCourseId: "_20_1" },
  ];
  incoming.status.courses.push({ id: "_20_1", code: "MATH 1131Q", announcements: true, grades: true, files: true });
  assert.equal(diffBackgroundSnapshot(old, incoming, empty(), NOW).added.length, 0);
  const partial = snapshot("partial"); partial.status.courses[0] = { ...partial.status.courses[0], grades: false, files: false, announcements: false };
  partial.grades.courses = []; partial.materials.courses = []; partial.tasks.announcements = [];
  const result = diffBackgroundSnapshot(old, partial, empty(), NOW);
  assert.deepEqual(result.snapshot.grades.courses, old.grades.courses.map(course => ({ ...course, observedAt: old.grades.takenAt })));
  assert.deepEqual(result.snapshot.materials.courses, old.materials.courses);
  assert.deepEqual(result.snapshot.tasks.announcements, old.tasks.announcements);
  assert.equal(result.added.length, 0);
});

test("retained and failed task reads preserve per-record freshness without inventing deadline moves", () => {
  const old = snapshot();
  const saved = { ...task(), observedAt: "2026-10-18T13:00:00.000Z" };
  old.tasks.feeds[0].events = [saved];
  const incoming = snapshot("retained");
  incoming.at = "2026-10-18T14:00:00.000Z";
  incoming.tasks.feeds[0].events = [{ ...task("_1_1", "2026-10-19T12:00:00.000Z"), observedAt: NOW.toISOString() }, task("_2_1")];
  const merged = diffBackgroundSnapshot(old, incoming, empty(), NOW);
  assert.equal(merged.snapshot.tasks.feeds[0].events.find((row: CalendarTask) => row.id === saved.id)?.observedAt, saved.observedAt);
  assert.equal(merged.added.filter((row: { kind: string }) => row.kind === "deadline-moved").length, 0);
  incoming.status.dueDates = false; incoming.status.todo = false;
  const failed = diffBackgroundSnapshot(old, incoming, empty(), NOW);
  assert.deepEqual(failed.snapshot.tasks.feeds[0].events, [saved]);
});

const remote = (id: string, title: string) => ({ key: "https://lms.uconn.edu/bbcswebdav/" + id, title, path: [] });
const lecture = remote("lecture", "Lecture.pdf");
const syllabus = remote("outline", "Course syllabus.pdf");

test("only a listed file can be fetched on demand and a 401 pauses subsequent reads", async () => {
  const reads: string[] = [];
  const f = fixture(async (url) => {
    reads.push(String(url));
    return reads.length === 1 ? new Response("pdf", { headers: { "content-type": "application/pdf" } }) : new Response(null, { status: 401 });
  });
  const data = snapshot();
  data.materials.courses[0].files.push(lecture);
  f.response(() => ({ ok: true, snapshot: data }));
  await f.manager.run();
  const get = (key: string) => message("material", { key });
  assert.equal((await f.manager.handle(get(lecture.key), popup)).ok, false);
  assert.equal((await f.manager.handle(get(lecture.key + "x"), sender())).ok, false);
  assert.equal((await f.manager.handle(get("folder:old.pdf"), sender())).ok, false);
  assert.deepEqual(reads, []);
  const result = await f.manager.handle(get(lecture.key), sender());
  assert.equal(result.ok, true);
  assert.equal(result.file.data, btoa("pdf"));
  assert.deepEqual(reads, [lecture.key]);
  assert.equal((await f.manager.handle(get(lecture.key), sender())).reason, "signedout");
  assert.equal(f.state().needsLogin, true);
  assert.equal(f.alarms.has(BACKGROUND_ALARM), false);
  await f.manager.run("alarm");
  assert.equal(f.reads(), 1);
});

test("small syllabi travel with the lease without downloading other materials or bloating the snapshot", async () => {
  const reads: string[] = [];
  const f = fixture(async (url) => {
    reads.push(String(url));
    return new Response("outline bytes", { headers: { "content-type": "application/pdf" } });
  });
  const data = snapshot();
  data.materials.courses[0].files.push(lecture, remote("sample", "Sample syllabus.pdf"), syllabus);
  f.response(() => ({ ok: true, snapshot: data }));
  await f.manager.run("alarm");
  assert.deepEqual(reads, [syllabus.key]);
  const offer = await f.manager.handle(message("claim"), sender());
  assert.equal(offer.syllabi[0].data, btoa("outline bytes"));
  assert.ok(!JSON.stringify(offer.snapshot).includes(btoa("outline bytes")));
  assert.deepEqual((await f.manager.handle(message("claim"), sender())).syllabi, offer.syllabi);
  await f.manager.handle(message("ack", { leaseId: offer.leaseId, revision: offer.snapshot.revision, savedSyllabi: [syllabus.key] }), sender());
  assert.ok(!JSON.stringify(f.data).includes(btoa("outline bytes")));
  data.revision = "two";
  await f.manager.run("alarm");
  assert.deepEqual(reads, [syllabus.key]);
  const replacement = remote("replacement", "Syllabus.pdf");
  data.revision = "three";
  data.materials.courses[0].files = [replacement];
  await f.manager.run("alarm");
  assert.deepEqual(reads, [syllabus.key, replacement.key]);
  const newer = await f.manager.handle(message("claim"), sender());
  assert.equal(newer.snapshot.materials.courses[0].files[0].key, replacement.key);
  assert.equal(newer.syllabi[0].key, replacement.key);
});

test("oversized and HTML responses never become cached syllabi or prevent metadata delivery", async () => {
  for (const headers of [new Headers({ "content-length": "5242881" }), new Headers({ "content-type": "text/html" })]) {
    let reads = 0;
    const f = fixture(async () => { reads++; return new Response("not a syllabus", { headers }); });
    const data = snapshot();
    data.materials.courses[0].files.push(syllabus);
    f.response(() => ({ ok: true, snapshot: data }));
    assert.ok((await f.manager.run()).ok);
    assert.equal(reads, 1);
    const offer = await f.manager.handle(message("claim"), sender());
    assert.equal(offer.snapshot.revision, "one");
    assert.equal(offer.syllabi?.length ?? 0, 0);
  }
});
