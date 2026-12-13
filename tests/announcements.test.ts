import assert from "node:assert/strict";
import test from "node:test";

import {
  ANNOUNCEMENTS_STORAGE_KEY,
  MAX_ANNOUNCEMENT_BODY,
  MAX_ANNOUNCEMENTS,
  computeAnnouncementId,
  isAnnouncement,
  parseAnnouncementCandidates,
  parseStoredAnnouncements,
  restoreAnnouncements,
  saveAnnouncements,
  serializeAnnouncements,
  postedTime,
  sortAnnouncements,
  type Announcement,
} from "../src/lib/announcements.ts";
import { recordVersions } from "../src/lib/announcement-versions.ts";
import { EMPTY_COURSE_BOOK } from "../src/lib/courses.ts";
import { buildSyncPayload, parseSyncPayload, serialiseSyncPayload } from "../src/lib/sync.ts";
import { mergeSyncPayload } from "../src/lib/sync-merge.ts";

const NOW = new Date("2026-09-23T12:00:00.000Z");

class MemoryStorage implements Storage {
  private values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

function candidate(overrides: Record<string, unknown> = {}) {
  return {
    courseCode: "NRE 1000E",
    title: "Midterm moved",
    body: "The midterm moves to the 14th.",
    posted: "9/17/26, 4:47 PM",
    announced: "2026-09-23T10:00:00.000Z",
    ...overrides,
  };
}

function taken(overrides: Partial<Announcement> = {}): Announcement {
  return {
    id: "abc12345",
    courseId: null,
    courseCode: "NRE 1000E",
    title: "Midterm moved",
    body: "The midterm moves to the 14th.",
    posted: "9/17/26, 4:47 PM",
    announced: "2026-09-23T10:00:00.000Z",
    ...overrides,
  };
}

// ----------------------------------------------------------------- identity

test("the same announcement collected twice keeps one id", () => {
  const first = computeAnnouncementId({
    courseCode: "NRE 1000E",
    title: "Midterm moved",
    posted: "9/17/26, 4:47 PM",
  });
  const second = computeAnnouncementId({
    courseCode: "NRE 1000E",
    title: "Midterm moved",
    posted: "9/17/26, 4:47 PM",
  });

  assert.equal(first, second);
});

test("the id does not depend on which device collected it", () => {
  // Course ids are per-device UUIDs, so the code is the only shared handle. If
  // this ever became id-based, the same announcement would double on sync.
  const here = parseAnnouncementCandidates([candidate()], NOW)[0];
  const there = parseAnnouncementCandidates([candidate()], NOW)[0];

  assert.equal(here.id, there.id);
});

test("a different title or posted time is a different announcement", () => {
  const base = computeAnnouncementId({
    courseCode: "NRE 1000E",
    title: "Midterm moved",
    posted: "9/17/26, 4:47 PM",
  });

  assert.notEqual(
    base,
    computeAnnouncementId({
      courseCode: "NRE 1000E",
      title: "Midterm moved again",
      posted: "9/17/26, 4:47 PM",
    }),
  );
  assert.notEqual(
    base,
    computeAnnouncementId({
      courseCode: "NRE 1000E",
      title: "Midterm moved",
      posted: "9/18/26, 9:00 AM",
    }),
  );
});

// ---------------------------------------------------------------- ingestion

test("a source announcement keeps its identity through title, time and course label edits, scoped to its HuskyCT course", () => {
  const source = { sourceId: "_11_1", sourceCourseId: "_203765_1" };
  const [first] = parseAnnouncementCandidates([candidate(source)], NOW);
  const [changed] = parseAnnouncementCandidates([candidate({ ...source, title: "New title", posted: "2026-10-01T14:00:00Z", courseCode: "NRE 1000E lecture" })], NOW);
  const [otherCourse] = parseAnnouncementCandidates([candidate({ ...source, sourceCourseId: "_203766_1" })], NOW);

  assert.equal(changed.id, first.id);
  assert.notEqual(otherCourse.id, first.id);
  assert.equal(first.sourceId, source.sourceId);
  assert.equal(first.sourceCourseId, source.sourceCourseId);
});

test("legacy or incomplete source information preserves the old identity without guessing a migration", () => {
  const legacy = candidate();
  const id = computeAnnouncementId(legacy);
  assert.equal(id, "9cfd4f68");
  for (const partial of [{}, { sourceId: "_11_1" }, { sourceCourseId: "_203765_1" }]) {
    assert.equal(parseAnnouncementCandidates([{ ...legacy, ...partial }], NOW)[0].id, id);
  }
  const sourced = parseAnnouncementCandidates([{ ...legacy, sourceId: "_11_1", sourceCourseId: "_203765_1" }], NOW)[0];
  assert.notEqual(sourced.id, id);
});

test("source identity accepts arbitrary sync strings without throwing or confusing id boundaries", () => {
  const rows = parseAnnouncementCandidates([
    candidate({ sourceCourseId: "a:b", sourceId: "c" }),
    candidate({ sourceCourseId: "a", sourceId: "b:c" }),
    candidate({ sourceCourseId: "_203765_1", sourceId: "\ud800" }),
  ], NOW);
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map((row) => row.id)).size, 3);
  assert.deepEqual(parseAnnouncementCandidates(JSON.parse(JSON.stringify(rows)), NOW), rows);
});

test("source identity survives storage and a real sync round trip, with edits merging into the same version history", () => {
  const [first] = parseAnnouncementCandidates([candidate({ sourceId: "_11_1", sourceCourseId: "_203765_1" })], NOW);
  const stored = parseStoredAnnouncements(serializeAnnouncements([first]))!;
  assert.deepEqual(stored, [first]);
  const [changed] = parseAnnouncementCandidates([{ ...first, title: "Midterm moved again", body: "The midterm moves to the 16th.", posted: "2026-10-01T14:00:00.000Z" }], NOW);
  const payload = parseSyncPayload(serialiseSyncPayload(buildSyncPayload({
    feeds: [], completedIds: [], courses: EMPTY_COURSE_BOOK, announcements: [changed], now: NOW,
  })))!;
  assert.equal(payload.announcements[0].sourceId, "_11_1");
  assert.equal(payload.announcements[0].sourceCourseId, "_203765_1");
  assert.equal(payload.announcements[0].id, first.id);
  const merged = mergeSyncPayload({ courses: EMPTY_COURSE_BOOK, completedIds: new Set(), subscriptions: [], announcements: stored }, payload);
  assert.equal(merged.addedAnnouncements, 0);
  assert.equal(merged.announcements.length, 1);
  assert.equal(merged.announcements[0].body, changed.body);
  const versions = recordVersions(recordVersions({}, [first], NOW), merged.announcements, new Date("2026-10-02T00:00:00Z"));
  assert.deepEqual(versions[first.id].map((version) => version.body), [first.body, changed.body]);
});

test("a new term can fill a delivery without evicting older announcements from local history", () => {
  const [saved] = parseAnnouncementCandidates([candidate({ sourceId: "_9_1", sourceCourseId: "_1_1" })], NOW);
  const items = Array.from({ length: MAX_ANNOUNCEMENTS + 1 }, (_, i) => ({
    ...saved, id: "new-" + i, sourceCourseId: "_2_1", sourceId: "_" + i + "_1",
  }));
  const payload = buildSyncPayload({ feeds: [], completedIds: [], courses: EMPTY_COURSE_BOOK, announcements: items });
  assert.equal(payload.announcements.length, MAX_ANNOUNCEMENTS);
  const merged = mergeSyncPayload({ courses: EMPTY_COURSE_BOOK, completedIds: new Set(), subscriptions: [], announcements: [saved] }, payload);
  const restored = parseStoredAnnouncements(serializeAnnouncements(merged.announcements))!;
  assert.equal(restored.length, MAX_ANNOUNCEMENTS + 1);
  assert.ok(restored.some((row) => row.id === saved.id));
});

test("a row with no title is dropped, because a title is the whole announcement", () => {
  const parsed = parseAnnouncementCandidates(
    [candidate({ title: "   " }), candidate({ title: "Kept" })],
    NOW,
  );

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, "Kept");
});

test("whitespace is collapsed the way the helper already collapses it", () => {
  const [parsed] = parseAnnouncementCandidates(
    [candidate({ body: "  two\n\nlines   here  " })],
    NOW,
  );

  assert.equal(parsed.body, "two lines here");
});

test("a missing posted time is null rather than an invented date", () => {
  const [parsed] = parseAnnouncementCandidates([candidate({ posted: "" })], NOW);

  assert.equal(parsed.posted, null);
});

test("a missing announced time falls back to the given now, not the wall clock", () => {
  const [parsed] = parseAnnouncementCandidates(
    [{ title: "No timestamp", announced: "not a date" }],
    NOW,
  );

  assert.equal(parsed.announced, NOW.toISOString());
});

test("a body is capped so one long announcement cannot fill the link", () => {
  const [parsed] = parseAnnouncementCandidates(
    [candidate({ body: "x".repeat(MAX_ANNOUNCEMENT_BODY + 500) })],
    NOW,
  );

  assert.equal(parsed.body.length, MAX_ANNOUNCEMENT_BODY);
});

test("a batch that repeats itself collapses to one row", () => {
  const parsed = parseAnnouncementCandidates([candidate(), candidate()], NOW);

  assert.equal(parsed.length, 1);
});

test("a later copy of a row in the same batch wins, because it is the fuller one", () => {
  const parsed = parseAnnouncementCandidates(
    [candidate({ body: "" }), candidate({ body: "Filled in" })],
    NOW,
  );

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].body, "Filled in");
});

test("anything that is not an array of records reads as nothing at all", () => {
  assert.deepEqual(parseAnnouncementCandidates(undefined, NOW), []);
  assert.deepEqual(parseAnnouncementCandidates("nope", NOW), []);
  assert.deepEqual(parseAnnouncementCandidates([null, 7, "x"], NOW), []);
});

// ------------------------------------------------------------------ storage

test("saved announcements come back", () => {
  const storage = new MemoryStorage();
  saveAnnouncements(storage, [taken()]);

  const restored = restoreAnnouncements(storage);

  assert.equal(restored.recoveredFromCorruptData, false);
  assert.equal(restored.announcements.length, 1);
  assert.equal(restored.announcements[0].title, "Midterm moved");
});

test("unreadable saved announcements are cleared, not left to fail every load", () => {
  const storage = new MemoryStorage();
  storage.setItem(ANNOUNCEMENTS_STORAGE_KEY, "{ not json");

  const restored = restoreAnnouncements(storage);

  assert.equal(restored.recoveredFromCorruptData, true);
  assert.equal(storage.getItem(ANNOUNCEMENTS_STORAGE_KEY), null);
});

test("a stored row missing a required field invalidates the whole store", () => {
  const storage = new MemoryStorage();
  storage.setItem(
    ANNOUNCEMENTS_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      announcements: [{ id: "x", title: "No body, no course, no date" }],
    }),
  );

  assert.equal(parseStoredAnnouncements(storage.getItem(ANNOUNCEMENTS_STORAGE_KEY)!), null);
});

test("the stored version is checked, so a future shape is not half-read", () => {
  const raw = JSON.stringify({ version: 2, announcements: [taken()] });

  assert.equal(parseStoredAnnouncements(raw), null);
});

test("a round trip through the serialiser is unchanged", () => {
  const list = [taken(), taken({ id: "def67890", title: "Second" })];
  const raw = serializeAnnouncements(list);

  assert.deepEqual(parseStoredAnnouncements(raw), list);
});

// ------------------------------------------------------------------ ordering

test("newest first", () => {
  const sorted = sortAnnouncements([
    taken({ id: "old", announced: "2026-09-01T10:00:00.000Z" }),
    taken({ id: "new", announced: "2026-09-20T10:00:00.000Z" }),
  ]);

  assert.deepEqual(
    sorted.map((entry) => entry.id),
    ["new", "old"],
  );
});

test("one sync stamps every row alike, so the order is by when each was posted", () => {
  const same = "2026-10-08T20:00:00.000Z";
  const sorted = sortAnnouncements([
    taken({ id: "a", title: "Alpha office hours", posted: "9/29/26, 1:14 PM", announced: same }),
    taken({ id: "z", title: "Zeta - the newest", posted: "10/8/26, 4:50 PM", announced: same }),
    taken({ id: "m", title: "Middle", posted: "10/8/26, 9:45 AM", announced: same }),
    taken({ id: "n", title: "A different year", posted: "12/31/25, 11:59 PM", announced: same }),
  ]);

  assert.deepEqual(sorted.map((entry) => entry.id), ["z", "m", "a", "n"]);
});

test("a posted line that is relative or missing is ordered by when it was seen", () => {
  const sorted = sortAnnouncements([
    taken({ id: "old", title: "Old", posted: "9/1/26, 8:00 AM", announced: "2026-10-08T20:00:00.000Z" }),
    taken({ id: "rel", title: "Relative", posted: "an hour ago, at 5:07 PM", announced: "2026-10-08T22:00:00.000Z" }),
    taken({ id: "none", title: "None", posted: null, announced: "2026-10-01T22:00:00.000Z" }),
  ]);

  assert.deepEqual(sorted.map((entry) => entry.id), ["rel", "none", "old"]);
});

test("a posted time is read as the helper writes it, in the reader's zone, and nothing else is", () => {
  assert.equal(postedTime("2026-10-08T20:50:00.000Z"), Date.parse("2026-10-08T20:50:00Z"));
  assert.equal(postedTime("2026-10-08T16:50:00-04:00"), Date.parse("2026-10-08T20:50:00Z"));
  assert.equal(postedTime("10/8/26, 4:50 PM"), new Date(2026, 9, 8, 16, 50).valueOf());
  assert.equal(postedTime("10/8/26, 12:05 AM"), new Date(2026, 9, 8, 0, 5).valueOf());
  assert.equal(postedTime("10/8/26, 12:05 PM"), new Date(2026, 9, 8, 12, 5).valueOf());
  assert.equal(postedTime("10/8/2026, 4:50\u202fPM"), new Date(2026, 9, 8, 16, 50).valueOf());
  for (const bad of [null, "", "7 hours ago, at 5:31 PM", "yesterday", "13/40/26, 4:50 PM x"]) assert.equal(postedTime(bad), null, String(bad));
});

test("rows collected in the same millisecond still have one fixed order", () => {
  // One page read stamps every row identically, so the sort has to break the tie
  // itself or the list reshuffles between loads and reads as a bug.
  const same = "2026-09-23T10:00:00.000Z";
  const forwards = sortAnnouncements([
    taken({ id: "b", title: "Beta", announced: same }),
    taken({ id: "a", title: "Alpha", announced: same }),
  ]);
  const backwards = sortAnnouncements([
    taken({ id: "a", title: "Alpha", announced: same }),
    taken({ id: "b", title: "Beta", announced: same }),
  ]);

  assert.deepEqual(
    forwards.map((entry) => entry.title),
    ["Alpha", "Beta"],
  );
  assert.deepEqual(
    backwards.map((entry) => entry.title),
    ["Alpha", "Beta"],
  );
});

test("the guard accepts what the parser produces and rejects a half row", () => {
  const [good] = parseAnnouncementCandidates([candidate()], NOW);

  assert.equal(isAnnouncement(good), true);
  assert.equal(isAnnouncement({ ...good, announced: "whenever" }), false);
  assert.equal(isAnnouncement({ ...good, id: "" }), false);
});
