import assert from "node:assert/strict";
import { test } from "node:test";

import type { CalendarTask } from "../src/lib/calendar-types.ts";
import { resolveTaskCourse, type Course } from "../src/lib/courses.ts";
import {
  ALL_COURSES, COURSE_WORKSPACE_KEY, buildCourseWorkspace, groupCourses, restoreCoursePreferences, saveCoursePreferences,
  type CoursePreference,
} from "../src/lib/course-workspace.ts";
import type { GradesSnapshot } from "../src/lib/grades.ts";
import { isSyllabus, type MaterialsIndex } from "../src/lib/materials.ts";

const now = new Date(2026, 8, 22, 12);
const earlier = new Date(2026, 8, 21, 12).toISOString();
const later = new Date(2026, 8, 23, 12).toISOString();
const math: Course = { id: "local-math", code: "MATH 1070Q", component: "LEC", isDefault: false };
const econ: Course = { id: "local-econ", code: "ECON 1201", component: null, isDefault: false };
const grades: GradesSnapshot = {
  version: 1, takenAt: earlier, term: "Fall 2026", courses: [{
    id: "_101_1", code: "MATH1070Q", items: [{ id: "_11_1", title: "Quiz", earned: 9, possible: 10, label: null, status: null }],
  }],
  changes: [{ courseId: "_101_1", itemId: "_11_1", kind: "new", from: null, at: earlier }],
};
const materials: MaterialsIndex = {
  version: 1, updatedAt: earlier, term: "Fall 2026", courses: [{
    id: "_101_1", code: "MATH 1070Q", files: [{ key: "folder:math/syllabus", path: ["Course information"], title: "MATH_Syllabus.pdf" }], links: [], tools: [],
  }],
};

function task(id: string, patch: Partial<CalendarTask> = {}): CalendarTask {
  return { id, title: id, course: "MATH 1070Q", start: later, dateKey: null, end: null, allDay: false, location: null, ...patch };
}

function workspace(patch: Partial<Parameters<typeof buildCourseWorkspace>[0]> = {}) {
  return buildCourseWorkspace({
    local: [], grades: null, materials: null, tasks: [], completedIds: new Set(), now, preferences: new Map(),
    taskCourse: (event) => resolveTaskCourse({ courses: [], assignments: {} }, event),
    titleForCode: (code) => code === "MATH 1070Q" ? "Mathematics for Business and Economics" : null,
    ...patch,
  });
}

test("an exact Blackboard ID joins grades and materials and the unique normalized code finds tasks", () => {
  const result = workspace({ grades, materials, local: [math], tasks: [task("Worksheet", { course: "MATH-1070Q" })] });
  assert.equal(result.courses.length, 1);
  const [course] = result.courses;
  assert.equal(course.id, "huskyct:_101_1");
  assert.equal(course.title, "Mathematics for Business and Economics");
  assert.equal(course.component, "LEC");
  assert.deepEqual(course.materials, { id: "_101_1", count: 1, syllabus: true });
  assert.equal(course.grades?.summary.percent, 90);
  assert.equal(course.grades?.changes, 1);
  assert.equal(course.upcoming[0].task.id, "Worksheet");
});

test("sessions with the same code remain separate and a code-only deadline stays neutral", () => {
  const old = { ...grades.courses[0], id: "_102_1", term: "Spring 2026" };
  const result = workspace({ grades: { ...grades, courses: [old, ...grades.courses] }, materials, tasks: [task("Reading")] });
  assert.equal(result.courses.length, 3);
  assert.equal(result.courses.find((course) => course.id === "huskyct:_102_1")?.materials, null);
  assert.equal(result.courses.find((course) => course.term === "Fall 2026")?.upcoming.length, 0);
  assert.equal(result.courses.find((course) => course.id === "code:MATH 1070Q")?.upcoming[0].task.title, "Reading");
});

test("folder materials join on one compatible code and term", () => {
  const folder = { ...materials.courses[0], id: "MATH 1070Q" };
  const combined = workspace({ grades, materials: { ...materials, courses: [folder] } });
  assert.equal(combined.courses.length, 1);
  assert.equal(combined.courses[0].materials?.id, folder.id);
  const otherTerm = workspace({ grades, materials: { ...materials, courses: [{ ...folder, term: "Spring 2026" }] } });
  assert.equal(otherTerm.courses.length, 2);
});

test("a task override selects its actual local section when two share a course code", () => {
  const lab: Course = { ...math, id: "math-lab", component: "LAB" };
  const event = task("Worksheet");
  const result = workspace({ local: [math, lab], tasks: [event], taskCourse: (item) => resolveTaskCourse({
    courses: [math, lab], assignments: { [event.id]: lab.id },
  }, item) });
  assert.equal(result.courses.find((course) => course.component === "LAB")?.upcoming.length, 1);
  assert.equal(result.courses.find((course) => course.component === "LEC")?.upcoming.length, 0);
});

test("assignments separate upcoming, overdue and completed and skip meetings and invalid dates", () => {
  const result = workspace({ local: [math], tasks: [
    task("third", { start: new Date(2026, 8, 24, 13).toISOString() }), task("later"), task("Overdue", { start: earlier }),
    task("Finished", { start: earlier }), task("Lecture", { kind: "class", start: earlier }), task("Undated", { start: "invalid" }),
    task("Today", { allDay: true, dateKey: "2026-09-22", start: "2026-09-22T00:00:00.000Z" }),
    task("Unlabelled", { course: null }),
  ], completedIds: new Set(["Finished"]) });
  const [row] = result.courses;
  assert.deepEqual(row.upcoming.map((item) => item.task.id), ["Today", "later", "third"]);
  assert.deepEqual(row.overdue.map((item) => item.task.id), ["Overdue"]);
  assert.equal(row.completed, 1);
  assert.equal(result.unassigned, 1);
});

test("a preference follows a newly connected course and a direct choice can undo the inherited pin", () => {
  const preferences = new Map<string, CoursePreference>([[`local:${math.id}`, { pinned: true, term: "Fall 2026" }]]);
  const first = workspace({ local: [math], grades, preferences });
  assert.equal(first.courses[0].preference.pinned, true);
  preferences.set("huskyct:_101_1", { pinned: false, term: null });
  const next = workspace({ local: [math], grades, preferences });
  assert.equal(next.courses[0].preference.pinned, false);
});

test("term groups sort by season and year, with pinned courses first in each group", () => {
  const local = [math, econ, { ...econ, id: "bio", code: "BIOL 1100" }, { ...econ, id: "stat", code: "STAT 1000Q" }];
  const preferences = new Map([
    [`local:${math.id}`, { pinned: true, term: "Fall 2026" }], [`local:${econ.id}`, { pinned: false, term: "fall 2026" }],
    ["local:bio", { pinned: false, term: "Spring 2027" }],
  ]);
  const { courses } = workspace({ local, preferences });
  const groups = groupCourses(courses, ALL_COURSES, "en-US");
  assert.deepEqual(groups.map((group) => group.term), ["Spring 2027", "Fall 2026", null]);
  assert.deepEqual(groups[1].courses.map((course) => course.label), ["MATH 1070Q", "ECON 1201"]);
});

test("search, term and scope compose, including a compact course code and catalogue title", () => {
  const { courses } = workspace({ local: [math, econ], grades, tasks: [task("Homework")], preferences: new Map([
    ["huskyct:_101_1", { pinned: true, term: null }],
  ]) });
  assert.equal(groupCourses(courses, { search: " math1070q BUSINESS ", term: "term:fall 2026", scope: "pinned" }, "en-US")[0].courses.length, 1);
  assert.equal(groupCourses(courses, { search: "", term: "unspecified", scope: "deadlines" }, "en-US").length, 0);
  assert.equal(groupCourses(courses, { search: "economics", term: "", scope: "deadlines" }, "en-US")[0].courses[0].id, "huskyct:_101_1");
});

test("preferences round trip independently and a bad record preserves its valid neighbours", () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (key: string, value: string) => { assert.equal(key, COURSE_WORKSPACE_KEY); raw = value; } };
  const preferences = new Map([["local:math", { pinned: true, term: "Fall 2026" }]]);
  assert.equal(saveCoursePreferences(storage, preferences), true);
  assert.deepEqual(restoreCoursePreferences(storage), preferences);
  raw = '{"version":1,"courses":{"empty":42,"good":{"pinned":true,"term":"  Spring   2027  "}}}';
  assert.deepEqual([...restoreCoursePreferences(storage)], [["good", { pinned: true, term: "Spring 2027" }]]);
  assert.equal(saveCoursePreferences(null, preferences), false);
});

test("syllabi are recognizable in English names and Chinese folder paths", () => {
  assert.equal(isSyllabus("STAT_1000Q-Syllabus.pdf"), true);
  assert.equal(isSyllabus("Course outline"), true);
  assert.equal(isSyllabus("Intro.pdf", ["教学大纲"]), true);
  assert.equal(isSyllabus("Lab instructions.pdf"), false);
});
