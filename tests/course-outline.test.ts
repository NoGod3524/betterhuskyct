import assert from "node:assert/strict";
import { test } from "node:test";

import { courseOutlineLookup } from "../src/lib/course-outline.ts";

const code = "STAT 1000Q";
const id = "_42_1";
const outline = "https://lms.uconn.edu/ultra/courses/_42_1/outline";
const section = { code, id };
const lecture = { course: code, sourceCourseId: id };
const lab = { code: " stat   1000q ", id: "_73_1" };

test("a source ID wins even without a label, and only a unique course gets a fallback", () => {
  const lookup = courseOutlineLookup({
    subscriptions: [{ events: [lecture] }],
    announcements: [{ courseCode: code, sourceCourseId: id }],
    courses: [lab, section, section],
  });
  assert.equal(lookup(code), null);
  assert.equal(lookup(code, id), outline);
  assert.equal(lookup(null, id), outline);
  assert.equal(lookup("CHEM 1127Q"), null);
  assert.equal(lookup(code, lab.id), "https://lms.uconn.edu/ultra/courses/_73_1/outline");
});

test("tasks, announcements, files, grades and the sync report can each supply or disambiguate an ID", () => {
  const same = { courseCode: "stat  1000Q", sourceCourseId: id };
  const other = { courseCode: code, sourceCourseId: lab.id };
  const lookup = courseOutlineLookup({
    subscriptions: [{ events: [lecture] }], announcements: [same], courses: [section, section],
  });
  assert.equal(lookup(" stat 1000q "), outline);
  assert.equal(courseOutlineLookup({ announcements: [same] })(code), outline);
  assert.equal(courseOutlineLookup({ courses: [section] })(code), outline);
  assert.equal(courseOutlineLookup({ courses: [section], announcements: [other] })(code), null);
  assert.equal(courseOutlineLookup({ subscriptions: [{ events: [lecture] }], courses: [lab] })(code), null);
});

test("demo courses cannot borrow a matching ID from a real gradebook", () => {
  const lookup = courseOutlineLookup({ courses: [section, { code: "ECON 1201", id }], demoCodes: [" stat 1000q "] });
  assert.equal(lookup(code), null);
  assert.equal(lookup("ECON 1201"), outline);
});

test("invalid IDs and local course labels never become destinations", () => {
  for (const bad of ["", "local", "42", "_42_1?x", "_42_1/../../", "_42_1#x", "https://example.org"]) {
    const lookup = courseOutlineLookup({ courses: [{ code, id: bad }] });
    assert.equal(lookup(code), null);
    assert.equal(lookup(code, bad), null);
    assert.equal(courseOutlineLookup({ courses: [section, { code, id: bad }] })(code), outline);
  }
});
