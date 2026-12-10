import assert from "node:assert/strict";
import { test } from "node:test";

import { createCalendarRefresher } from "../src/lib/calendar-refresh.ts";
import type { CalendarImportResult, CalendarTask } from "../src/lib/calendar-types.ts";
import type { Subscription } from "../src/lib/subscriptions.ts";

const timestamp = "2026-09-21T15:00:00.000Z";
const task: CalendarTask = {
  id: "reading", title: "Reading", start: timestamp, allDay: false, course: null, dateKey: null, end: null, location: null,
};
const original: Subscription = {
  id: "a", name: "Original", courseId: "math", url: "https://example.edu/calendar.ics", importedAt: timestamp,
  lastError: null, events: [task],
};
const result: CalendarImportResult = { calendarName: "Updated", importedAt: "2026-09-22T15:00:00.000Z", events: [] };

function harness(load: (url: string) => Promise<CalendarImportResult>) {
  let subscriptions = [original];
  const refresh = createCalendarRefresher();
  const replace = (next: Subscription[]) => { subscriptions = next; };
  const read = () => subscriptions;
  return { read, replace, refresh: () => refresh("a", { read, write: replace, load, failure: "Unavailable" }) };
}

test("matching refreshes share work and keep a course edit made in flight", async () => {
  const response = Promise.withResolvers<CalendarImportResult>();
  let requests = 0;
  const app = harness(() => { requests++; return response.promise; });
  const first = app.refresh();
  app.replace([{ ...original, courseId: "econ" }]);
  const second = app.refresh();
  assert.equal(first, second);
  response.resolve(result);
  assert.deepEqual(await first, { kind: "updated", events: 0 });
  assert.equal(requests, 1);
  assert.equal(app.read()[0].courseId, "econ");
  assert.equal(app.read()[0].importedAt, result.importedAt);
});

test("a refresh that loses its feed cannot change storage or surface an old error", async () => {
  const response = Promise.withResolvers<CalendarImportResult>();
  const app = harness(() => response.promise);
  const pending = app.refresh();
  app.replace([]);
  response.reject(new Error("Offline"));
  assert.deepEqual(await pending, { kind: "skipped" });
  assert.deepEqual(app.read(), []);
});

test("a sync or new response that replaces events supersedes an in-flight refresh", async () => {
  const old = Promise.withResolvers<CalendarImportResult>();
  const recent = Promise.withResolvers<CalendarImportResult>();
  let requests = 0;
  const app = harness(() => ++requests === 1 ? old.promise : recent.promise);
  const pending = app.refresh();
  app.replace([{ ...original, events: [{ ...task, title: "Synced reading" }] }]);
  const newer = app.refresh();
  recent.resolve({ ...result, calendarName: "Newer response" });
  assert.equal((await newer).kind, "updated");
  old.resolve(result);
  assert.deepEqual(await pending, { kind: "skipped" });
  assert.equal(app.read()[0].name, "Newer response");
});

test("a failed refresh keeps the cache and a retry clears the stale marker", async () => {
  let requests = 0;
  const app = harness(async () => {
    if (++requests === 1) throw new Error("Offline");
    return result;
  });
  assert.deepEqual(await app.refresh(), { kind: "failed", message: "Offline" });
  assert.deepEqual(app.read()[0], { ...original, lastError: "Offline" });
  assert.equal((await app.refresh()).kind, "updated");
  assert.equal(app.read()[0].lastError, null);
});

test("without a remembered link there is no refresh request", async () => {
  const app = harness(async () => assert.fail("an unremembered feed was downloaded"));
  app.replace([{ ...original, url: null }]);
  assert.deepEqual(await app.refresh(), { kind: "skipped" });
});
