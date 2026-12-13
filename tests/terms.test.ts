import assert from "node:assert/strict";
import test from "node:test";
import { createChangeId } from "../src/lib/changes.ts";
import { markChangesSeen, type GradesSnapshot } from "../src/lib/grades.ts";
import { campusTerm, mergeTerms, parseTerms, projectTerm, scopedGrades, scopedMaterials, withTerm } from "../src/lib/terms.ts";

test("campus dates for the archive prompt use Connecticut time, including winter session", () => {
  assert.equal(campusTerm(new Date("2027-01-01T04:59Z")), "1268");
  assert.equal(campusTerm(new Date("2027-01-01T05:00Z")), "1271");
  assert.equal(campusTerm(new Date("2027-01-22T04:59Z")), "1271");
  assert.equal(campusTerm(new Date("2027-01-22T05:00Z")), "1273");
  assert.equal(campusTerm(new Date("2027-06-01T04:00Z")), "1275");
  assert.equal(campusTerm(new Date("2027-08-01T04:00Z")), "1278");
  assert.equal(withTerm("/courses/cse-1010?tab=tasks", "1268"), "/courses/cse-1010?tab=tasks&term=1268");
  assert.equal(withTerm("/courses", "1268&other=1"), "/courses");
});

test("untrusted term metadata cannot hide unknown courses or change existing course identities", () => {
  const store = parseTerms(JSON.stringify({ version: 1, courses: { _1_1: "1268", _2_1: "1262", code: "1268" },
    archived: { "1268": true, "1271": "yes", "1234": true } }));
  assert.deepEqual(mergeTerms(store, { _1_1: "1271", _3_1: "1273" }), {
    version: 1, courses: { _1_1: "1268", _3_1: "1273" }, archived: { "1268": true },
  });
  assert.deepEqual(parseTerms("broken"), parseTerms(null));
  assert.equal(projectTerm(store, null, [], [], []).scope.includes("_2_1"), true);
});

test("viewing a term isolates grade changes, files and history without modifying saved snapshots", () => {
  const store = { version: 1 as const, courses: { _1_1: "1268", _2_1: "1271" }, archived: { "1268": true } };
  const daily = projectTerm(store, null, [], [], []).scope;
  const archive = projectTerm(store, "1268", [], [], []).scope;
  const at = "2026-12-18T00:00:00Z";
  const courses = ["_1_1", "_2_1", "_3_1"].map((id) => ({ id, code: "CSE 1010", items: [], files: [], links: [], tools: [] }));
  const grades: GradesSnapshot = { version: 1, takenAt: at, term: null, courses,
    changes: courses.map(({ id }) => ({ courseId: id, itemId: "exam", kind: "new", from: null, at })) };
  const files = { version: 1 as const, updatedAt: at, term: null, courses };
  assert.equal(scopedGrades(grades, daily)?.courses.length, 2);
  assert.equal(scopedGrades(grades, archive)?.changes?.[0].courseId, "_1_1");
  assert.equal(markChangesSeen(grades, new Set(["_2_1", "_3_1"])).changes?.length, 1);
  assert.equal(scopedMaterials(files, archive)?.courses.length, 1);
  assert.equal(scopedMaterials(files, daily)?.courses.length, 2);
  assert.equal(grades.changes?.length, 3);
  assert.equal(files.courses.length, 3);
  for (const kind of ["grade", "file-new"] as const) {
    const entry = { id: createChangeId(kind, "_1_1", "a"), kind, title: "Exam", courseCode: "CSE 1010", at, read: false };
    assert.equal(daily.includesChange(entry), false);
    assert.equal(archive.includesChange(entry), true);
  }
});
