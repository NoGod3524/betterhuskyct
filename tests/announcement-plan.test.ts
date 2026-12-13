import assert from "node:assert/strict";
import test from "node:test";
import { addFound, announcementKey, announcementSignature, EMPTY_PLAN_STATE, markFailed, markRead, parsePlanState, suggestionId } from "../src/lib/ai-plan.ts";
import { EMPTY_DECISIONS, dismiss } from "../src/lib/announcement-decisions.ts";
import { announcementCandidates, announcementPlan, savedWork } from "../src/lib/announcement-plan.ts";
import type { Announcement } from "../src/lib/announcements.ts";
import type { CalendarTask } from "../src/lib/calendar-types.ts";

const entry: Announcement = {
  id: "one", title: "Dates", body: "Quiz 3 is due October 9, 2026. Homework 5 is due next class.",
  sourceCourseId: "_1_1", courseCode: "STAT 1000Q", courseId: null, posted: "2026-10-03T14:00:00Z", announced: "2026-10-03T14:00:00Z",
};
const first = { title: "Quiz 3", date: "2026-10-09", time: null, kind: "quiz" as const, source: 1, evidence: "Quiz 3 is due October 9, 2026." };
const second = { ...first, title: "HW 5", date: null, kind: "assignment" as const, evidence: "Homework 5 is due next class." };
const rows = [entry];
const candidates = announcementCandidates(rows);
const key = announcementKey(entry.id);
const signature = announcementSignature(entry);
const enabled = { ...EMPTY_PLAN_STATE, enabled: true, enabledAt: entry.announced };
const read = markRead(enabled, key, signature);
const state = addFound(read, [first, second], {
  course: entry.courseCode, sourceCourseId: entry.sourceCourseId, from: "announcement",
  announcementId: () => entry.id, fromLabel: () => entry.title, foundAt: entry.announced,
});
const empty = savedWork([], []);

test("only the current revision can suppress local actions, including on failed reads and retries", () => {
  const owner = (plan: typeof state, available = true, stopped = false) =>
    announcementPlan(rows, candidates, plan, EMPTY_DECISIONS, empty, available, stopped).panels.get(entry.id)?.owner;
  assert.equal(owner(enabled), "queued");
  assert.equal(owner(read), "read");
  assert.equal(owner(read, false), "rules");
  assert.equal(owner(enabled, true, true), "rules");
  const failed = markFailed(enabled, key, signature);
  assert.equal(owner(failed), "rules");
  assert.equal(owner(markFailed(failed, key, signature)), "rules");
  assert.equal(owner(markRead(enabled, key, "old")), "queued");
  const stale = announcementPlan(rows, candidates, markRead(state, key, "old"), EMPTY_DECISIONS, empty, true, false);
  assert.equal(stale.pending.length, 0);
});

test("a matching date and number in another HuskyCT section cannot hide a real task", () => {
  const task: CalendarTask = { id: "custom-original", title: "Quiz 3", course: "STAT 1000Q", dateKey: first.date,
    sourceCourseId: "_2_1", allDay: true, kind: "assignment", start: "2026-10-09T00:00:00Z", end: null, location: null };
  const todo = { id: "offline", title: "Homework 5", course: "STAT 1000Q", sourceCourseId: "_1_1", note: null, done: false, addedAt: entry.announced };
  for (const same of [false, true]) {
    const work = savedWork([{ ...task, sourceCourseId: same ? "_1_1" : "_2_1" }], [todo]);
    const result = announcementPlan(rows, candidates, state, EMPTY_DECISIONS, work, true, false);
    assert.deepEqual(result.pending.map((item) => item.title), same ? [] : ["Quiz 3"]);
    assert.equal(result.panels.get(entry.id)?.pending, same ? 0 : 1);
    const local = announcementPlan(rows, candidates, EMPTY_PLAN_STATE, EMPTY_DECISIONS, work, false, false);
    assert.equal(local.panels.get(entry.id)?.pending, same ? 0 : 1);
  }
});

test("legacy verdicts and rule dismissals still prevent a duplicate after restoring a backup", () => {
  const legacy = parsePlanState(JSON.stringify({ ...read, enabled: false,
    decided: { [suggestionId(entry.courseCode, first.title, first.date)]: "added" } }));
  const local = announcementPlan(rows, candidates, legacy, EMPTY_DECISIONS, empty, false, false);
  assert.equal(local.panels.get(entry.id)?.pending, 1);
  const decisions = dismiss(EMPTY_DECISIONS, candidates.get(entry.id)![1].id);
  const active = announcementPlan(rows, candidates, state, decisions, empty, true, false);
  assert.deepEqual(active.pending.map((item) => item.title), ["Quiz 3"]);
});
