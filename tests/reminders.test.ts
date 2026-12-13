import assert from "node:assert/strict";
import test from "node:test";

import type { CalendarTask } from "../src/lib/calendar-types.ts";
import { dueSoonTasks, dueTimestamp, parseReminderView, planReminders, reminderView } from "../src/lib/reminders.ts";
import { parseTerms } from "../src/lib/terms.ts";

// September 8, 2026 at 10:00 local time.
const NOW = new Date(2026, 8, 8, 10, 0, 0);

function localIso(year: number, month: number, day: number, hours = 12, minutes = 0) {
  return new Date(year, month, day, hours, minutes, 0).toISOString();
}

function makeTask(overrides: Partial<CalendarTask> & { id: string }): CalendarTask {
  return {
    title: overrides.id,
    course: null,
    start: localIso(2026, 8, 8, 12),
    dateKey: null,
    end: null,
    allDay: false,
    location: null,
    ...overrides,
  };
}

test("dueTimestamp uses the start time for timed tasks", () => {
  const task = makeTask({ id: "timed", start: localIso(2026, 8, 8, 14, 30) });

  assert.equal(dueTimestamp(task), new Date(2026, 8, 8, 14, 30, 0).valueOf());
});

test("dueTimestamp uses the end of the day for all-day tasks", () => {
  const task = makeTask({
    id: "all-day",
    allDay: true,
    dateKey: "2026-09-09",
    start: localIso(2026, 8, 8, 0, 0),
  });

  assert.equal(dueTimestamp(task), new Date(2026, 8, 9, 23, 59, 59, 999).valueOf());
});

test("dueTimestamp returns null when the date cannot be parsed", () => {
  assert.equal(dueTimestamp(makeTask({ id: "broken", start: "not-a-date" })), null);
});

test("dueSoonTasks keeps only tasks inside the 24h window, soonest first", () => {
  const tasks = [
    makeTask({ id: "in-20h", start: localIso(2026, 8, 9, 6, 0) }),
    makeTask({ id: "in-2h", start: localIso(2026, 8, 8, 12, 0) }),
    makeTask({ id: "too-far", start: localIso(2026, 8, 10, 12, 0) }),
    makeTask({ id: "already-past", start: localIso(2026, 8, 8, 8, 0) }),
  ];

  assert.deepEqual(
    dueSoonTasks(tasks, NOW).map((task) => task.id),
    ["in-2h", "in-20h"],
  );
});

test("dueSoonTasks leaves a class meeting out of the due count", () => {
  const tasks = [
    makeTask({ id: "lecture", kind: "class", start: localIso(2026, 8, 8, 12, 0) }),
    makeTask({ id: "quiz", kind: "assignment", start: localIso(2026, 8, 8, 12, 0) }),
    makeTask({ id: "plain", start: localIso(2026, 8, 8, 12, 0) }),
  ];

  assert.deepEqual(
    dueSoonTasks(tasks, NOW).map((task) => task.id).sort(),
    ["plain", "quiz"],
  );
});

test("dueSoonTasks treats an all-day task dated today as due today", () => {
  const tasks = [
    makeTask({
      id: "today",
      allDay: true,
      dateKey: "2026-09-08",
      start: localIso(2026, 8, 8, 0, 0),
    }),
    makeTask({
      id: "tomorrow",
      allDay: true,
      dateKey: "2026-09-09",
      start: localIso(2026, 8, 9, 0, 0),
    }),
  ];

  assert.deepEqual(
    dueSoonTasks(tasks, NOW).map((task) => task.id),
    ["today"],
  );
});

test("a reminder receipt belongs to one task and deadline, independently of its neighbors and lead time", () => {
  const now = +NOW;
  const a = { uid: "a", due: now + 1_800_000 }, b = { uid: "b", due: now + 3_600_000 };
  const view = { rows: [a, b], archived: [] };
  assert.deepEqual(planReminders(null, view, [], 24, now).ready, [a, b]);
  assert.deepEqual(planReminders(null, view, [a], 2, now).ready, [b]);
  assert.deepEqual(planReminders(null, view, [a, b], 24, now).ready, []);
  const moved = { ...a, due: now + 3_000_000 };
  assert.deepEqual(planReminders(null, { ...view, rows: [moved] }, [a], 2, now).ready, [moved]);
  assert.deepEqual(planReminders(null, view, [a, moved, b], 2, now).ready, []);
  assert.deepEqual(planReminders(null, view, [a], 24, b.due), { ready: [], next: null, kept: [] });
});

test("a deadline at the edge of the window triggers once, and a missed deadline never triggers", () => {
  const now = +NOW;
  const edge = { uid: "edge", due: now + 7_200_000 };
  const view = { rows: [edge, { uid: "later", due: edge.due + 1 }, { uid: "overdue", due: now }], archived: [] };
  assert.deepEqual(planReminders(null, view, [], 2, now), { ready: [edge], next: now + 1, kept: [] });
  assert.deepEqual(planReminders(null, view, [], 0, now).ready, []);
});

test("edits retain the original task identity, no private notes or titles enter the reminder view", () => {
  const start = new Date(+NOW + 3_600_000).toISOString();
  const original = makeTask({ id: "id:" + start, title: "Private title", start });
  const edited = { ...original, start: new Date(+NOW + 8 * 3_600_000).toISOString(), note: "Private note" };
  const view = reminderView([original], [edited], [], new Set(), new Set(), parseTerms(null));
  assert.deepEqual(view, { rows: [{ uid: "id", due: Date.parse(edited.start), override: true }], archived: [] });
  assert.equal(planReminders(null, view, [], 2, +NOW).next, +NOW + 6 * 3_600_000);
});

test("class meetings, hidden, completed and archived tasks never enter the active queue", () => {
  const task = (id: string) => makeTask({ id });
  const view = reminderView([], [task("open"), task("tick"), { ...task("class"), kind: "class" },
    { ...task("old"), sourceCourseId: "_1_1" }], [task("hide")], new Set(["tick"]), new Set(),
    { version: 1, courses: { _1_1: "1268" }, archived: { "1268": true } });
  assert.deepEqual(view.archived, ["_1_1"]);
  assert.deepEqual(planReminders(null, view, [], 24, +NOW).ready.map((item) => item.uid), ["open"]);
});

test("an all-day reminder is scheduled from the end of the local day", () => {
  const task = makeTask({ id: "whole", allDay: true, dateKey: "2026-09-08" });
  const view = reminderView([], [task], [], new Set(), new Set(), parseTerms(null));
  assert.equal(planReminders(null, view, [], 2, +NOW).next, +new Date(2026, 8, 8, 21, 59, 59, 999));
});

test("the reminder relay rejects malformed rows and discards unrelated fields", () => {
  const row = { uid: "a", due: +NOW };
  for (const wrong of [{ due: "today" }, { uid: 4 }, { blocked: "true" }, { due: Infinity }]) {
    assert.equal(parseReminderView({ rows: [{ ...row, ...wrong }], archived: [] }), null);
  }
  assert.equal(parseReminderView({ rows: [], archived: ["bad"] }), null);
  assert.ok(!JSON.stringify(parseReminderView({ rows: [{ ...row, note: "Private" }], archived: [] })).includes("Private"));
});
