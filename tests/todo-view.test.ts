import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";

import type { GradesSnapshot } from "../src/lib/grades.ts";
import { openGradesStore } from "../src/lib/grades-store.ts";
import { EMPTY_COURSE_BOOK } from "../src/lib/courses.ts";
import { restoreEventOverlay } from "../src/lib/event-overlay.ts";
import { t } from "../src/lib/i18n.ts";
import { buildSyncPayload } from "../src/lib/sync.ts";
import { REOPENED_STORAGE_KEY } from "../src/lib/task-status.ts";
import { deliverSync } from "./support/deliver.ts";
import { installDom } from "./support/dom.ts";

/**
 * The To-do page on the real provider: tasks imported, grades arriving, and
 * what is done worked out from them.
 */
const dom = installDom();
const { createElement, act, Fragment } = await import("react");
const { createRoot } = await import("react-dom/client");
const { CalendarProvider, useCalendar } = await import("../src/components/calendar-provider.tsx");
const { TodoSection } = await import("../src/components/todo-section.tsx");
const { TodaySection } = await import("../src/components/today-section.tsx");

type Calendar = ReturnType<typeof useCalendar>;
const { window } = dom;
after(() => dom.uninstall());
beforeEach(() => {
  window.localStorage.clear();
});

const DAY = 86_400_000;
const inDays = (days: number, hour = 20) => {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

type Event = { id: string; title: string; course: string | null; start: string; sourceCourseId?: string };
const event = ({ id, title, course, start, sourceCourseId }: Event) => ({
  id: `${id}:${start}`,
  sourceCourseId,
  title,
  course,
  start,
  dateKey: null,
  end: null,
  allDay: false,
  location: null,
  kind: "assignment" as const,
});

const EVENTS: Event[] = [
  { id: "hw41", title: "Section 4.1 Homework", course: "MATH 1070Q", start: inDays(2) }, // handed in
  { id: "hw42", title: "Section 4.2 Homework", course: "MATH 1070Q", start: inDays(3) }, // graded
  { id: "hw43", title: "Section 4.3 Homework", course: "MATH 1070Q", start: inDays(4) }, // not yet
  { id: "essay", title: "Essay draft", course: "SOCI 1501", start: inDays(5) }, // not in the gradebook
  { id: "missed", title: "Reading response", course: "SOCI 1501", start: inDays(-2) }, // overdue
];

const GRADES: GradesSnapshot = {
  version: 1,
  term: "Fall 2026",
  takenAt: new Date().toISOString(),
  courses: [
    {
      id: "_203765_1",
      code: "MATH 1070Q",
      items: [
        { id: "_1_1", title: "Section 4.1 Homework", status: "1 attempt submitted", earned: null, possible: null, label: "Not graded" },
        { id: "_2_1", title: "Section 4.2 Homework", status: "1 attempt submitted", earned: 105, possible: 100, label: null },
        { id: "_3_1", title: "Section 4.3 Homework", status: null, earned: null, possible: null, label: "Not graded" },
      ],
    },
  ],
};

async function mountTodo(options: { grades?: GradesSnapshot | null; extra?: Event[]; colors?: Record<string, string>; today?: boolean } = {}) {
  if (options.grades) await (await openGradesStore()).put(options.grades);

  const incoming = (
    buildSyncPayload({
      feeds: [{ name: "HuskyCT to-do", courseId: null, importedAt: new Date().toISOString(), events: [...EVENTS, ...(options.extra ?? [])].map(event) }],
      completedIds: [],
      courses: EMPTY_COURSE_BOOK,
      courseColors: options.colors,
    })
  );

  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  let latest: Calendar | null = null;
  function Probe() {
    latest = useCalendar();
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => {
    root.render(
      createElement(CalendarProvider, {
        initialNow: new Date().toISOString(),
        children: createElement(Fragment, null, createElement(Probe), createElement(options.today ? TodaySection : TodoSection)),
      }),
    );
  });
  await settle();
  await act(async () => void (await deliverSync(window, incoming)));
  await settle(50);
  await settle(80);

  return {
    container,
    get calendar(): Calendar {
      return latest!;
    },
    text: () => container.textContent ?? "",
    button: (label: string) => [...container.querySelectorAll("button")].find((b) => (b.textContent ?? "").includes(label)),
    checkbox: (title: string) =>
      [...container.querySelectorAll("input[type=checkbox]")].find((i) => (i.getAttribute("aria-label") ?? "").includes(title)) as unknown as HTMLInputElement,
    click: (el: unknown) => act(async () => (el as HTMLElement).click()),
    unmount: () => act(async () => root.unmount()),
  };
}

async function settle(ms = 30) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

/** The part of the page before "Done (n)", which is where the open work is. */
const openPart = (text: string) => text.split(t("en", "todo.done", { count: 2 }))[0];

test("Today keeps overdue work visible without counting it in the next seven days", async () => {
  const view = await mountTodo({ today: true, grades: GRADES, extra: [
    { id: "later", title: "Next month", course: "MATH 1070Q", start: inDays(12) },
  ] });
  const visibleCounts = () => [...view.container.querySelectorAll(".today-stats strong")].map((node) => node.textContent);
  try {
    for (const locale of ["en", "zh-CN"] as const) {
      await act(async () => view.calendar.changeLocale(locale));
      assert.ok(view.text().includes(t(locale, "today.summary", { today: 0, overdue: 1, week: 2 })));
      assert.deepEqual(visibleCounts(), ["0", "1", "2"]);
      assert.equal(view.container.querySelector('a[href="/tasks"]')?.textContent, t(locale, "today.allTasks"));
      assert.deepEqual([...view.container.querySelectorAll("h2")].map((node) => node.id), ["due-heading", "changes-heading"]);
    }
    for (const title of ["Essay draft", "Section 4.3 Homework"]) await view.click(view.checkbox(title));
    assert.ok(view.text().includes(t("zh-CN", "today.summary", { today: 0, overdue: 1, week: 0 })));
    assert.deepEqual(visibleCounts(), ["0", "1", "0"]);
    assert.ok(view.checkbox("Reading response"));
    assert.ok(!view.text().includes(t("zh-CN", "today.nothingDue")));
  } finally { await view.unmount(); }
});

test("cards show saved notes and hide overdue work without counting it as done, even after another sync", async () => {
  const view = await mountTodo({ grades: GRADES });
  const id = view.calendar.tasks.find((task) => task.title === "Reading response")!.id;
  try {
    await act(async () => view.calendar.editEvent(id, { title: "Cancelled reading", note: "See the announcement" }));
    const card = view.checkbox("Cancelled reading").closest("article")!;
    assert.ok(card.textContent?.includes("See the announcement"), "the card omitted the note");
    await view.click(card.querySelector("button[aria-expanded]"));
    await view.click(view.button("Hide task"));
    assert.equal(view.calendar.tasks.some((task) => task.id === id), false);
    assert.equal(view.calendar.doneIds.has(id), false);
    assert.ok(view.text().includes(t("en", "todo.completedOf", { completed: 2, total: 4 })));
    assert.equal(view.checkbox("Cancelled reading"), undefined);
  } finally { await view.unmount(); }

  const next = await mountTodo();
  try {
    assert.equal(next.checkbox("Cancelled reading"), undefined);
    await next.click(next.button("Hidden tasks"));
    assert.ok(next.text().includes("Cancelled reading"));
    await next.click(next.button("Show again"));
    const restored = next.checkbox("Cancelled reading");
    assert.equal(restored.checked, false);
    assert.ok(restored.closest("article")?.textContent?.includes("See the announcement"));
    assert.ok(next.text().includes(t("en", "todo.completedOf", { completed: 2, total: 5 })));
    assert.deepEqual(restoreEventOverlay(window.localStorage).deletedIds, []);
  } finally { await next.unmount(); }
});

test("saving just a note on a card never pins a synced title or rounds a deadline", async () => {
  const view = await mountTodo();
  try {
    const card = view.checkbox("Essay draft").closest("article")!;
    const actions = card.querySelector("button[aria-expanded]");
    assert.ok(actions, "no task actions");
    await view.click(actions);
    await view.click(view.button("Add note"));
    const field = window.document.querySelector('[role="dialog"] textarea')!;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(field, "Print both pages");
    await act(async () => { field.dispatchEvent(new window.Event("input", { bubbles: true })); });
    const save = [...window.document.querySelectorAll('[role="dialog"] button')].find((button) => button.textContent === t("en", "calendar.save"));
    await view.click(save);
    const id = view.calendar.tasks.find((task) => task.title === "Essay draft")!.id;
    assert.deepEqual(restoreEventOverlay(window.localStorage).edits[id], { note: "Print both pages" });
    assert.ok(card.textContent?.includes("Print both pages"));
  } finally { await view.unmount(); }
});

test("a dated AI suggestion can be hidden and restored with its evidence and tick intact", async () => {
  const view = await mountTodo();
  try {
    const id = "custom-syllabus-1";
    const note = 'AI · Syllabus: "Submit the lab by Friday."';
    await act(async () => { view.calendar.addCustomEvent({
      id, title: "Lab hand-in", course: "SOCI 1501", start: inDays(2), end: null, allDay: false, location: null, note,
    }); });
    assert.ok(view.checkbox("Lab hand-in").closest("article")?.textContent?.includes(note));
    await view.click(view.checkbox("Lab hand-in"));
    await view.click(view.button(t("en", "todo.done", { count: 1 })));
    await view.click(view.checkbox("Lab hand-in").closest("article")!.querySelector("button[aria-expanded]"));
    await view.click(view.button("Hide task"));
    assert.equal(view.checkbox("Lab hand-in"), undefined);
    assert.ok(view.text().includes(t("en", "todo.completedOf", { completed: 0, total: 5 })));
    await view.click(view.button("Hidden tasks"));
    await view.click(view.button("Show again"));
    assert.equal(view.checkbox("Lab hand-in").checked, true);
    assert.equal(view.calendar.eventNoteFor(id), note);
  } finally { await view.unmount(); }
});

test("the card opens its own section and withdraws ambiguous links when grades arrive", async () => {
  const view = await mountTodo({ extra: [
    { id: "lab", title: "Lab notes", course: "math  1070q", start: inDays(1), sourceCourseId: "_42_1" },
  ] });
  const link = (title: string) => view.checkbox(title)?.closest("article")?.querySelector("a");
  try {
    const lab = "https://lms.uconn.edu/ultra/courses/_42_1/outline";
    assert.equal(link("Lab notes")?.getAttribute("href"), lab);
    assert.equal(link("Lab notes")?.getAttribute("target"), "_blank");
    assert.equal(link("Lab notes")?.getAttribute("rel"), "noopener noreferrer");
    assert.equal(link("Lab notes")?.closest("label"), null);
    assert.equal(link("Section 4.3 Homework")?.getAttribute("href"), lab);
    assert.equal(link("Essay draft"), null);

    await act(async () => { await (await openGradesStore()).put(GRADES); });
    assert.equal(link("Lab notes")?.getAttribute("href"), lab);
    assert.equal(link("Section 4.3 Homework"), null);
  } finally {
    await view.unmount();
  }
});

test("seven day buttons filter the main cards once and combine with a course in either order", async () => {
  const view = await mountTodo({ grades: GRADES, extra: [
    { id: "lab", title: "Lab report", course: "SOCI 1501", start: inDays(4, 15) },
  ] });
  try {
    assert.deepEqual([...view.container.querySelectorAll("h1")].map((node) => node.textContent), [t("en", "todo.heading")]);
    const buttons = () => [...view.container.querySelectorAll('[role="group"][aria-label="Due in the next 7 days"] button')];
    const titles = () => [...view.container.querySelectorAll("article input[type=checkbox]")].map((box) => box.getAttribute("aria-label"));
    assert.equal(buttons().length, 7);
    assert.ok(buttons()[4].getAttribute("aria-label")?.includes("2 due"));
    await view.click(buttons()[4]);
    assert.equal(buttons()[4].getAttribute("aria-pressed"), "true");
    assert.equal(titles().length, 2);
    assert.ok(view.checkbox("Lab report") && view.checkbox("Section 4.3 Homework"));
    assert.ok(!view.checkbox("Reading response") && !view.checkbox("Essay draft"));
    await view.click(view.button("SOCI 1501"));
    assert.equal(titles().length, 1);
    assert.ok(view.checkbox("Lab report"));
    assert.ok(buttons()[4].getAttribute("aria-label")?.includes("1 due"));
    await view.click(buttons()[4]);
    assert.ok(view.checkbox("Reading response") && view.checkbox("Essay draft"));
    assert.ok(!view.checkbox("Section 4.3 Homework"));
    await view.click(buttons()[5]);
    assert.equal(titles().length, 1);
    assert.ok(view.checkbox("Essay draft"));
    await view.click(view.checkbox("Essay draft"));
    assert.equal(titles().length, 0);
    assert.ok(buttons()[5].getAttribute("aria-label")?.includes("0 due"));
    assert.ok(view.text().includes("No open tasks due on this day."));
    await view.click(buttons()[5]);
    assert.ok(view.checkbox("Reading response"));
  } finally { await view.unmount(); }
});

test("work HuskyCT says is handed in or graded is done, and the rest is still to do", async () => {
  const view = await mountTodo({ grades: GRADES });
  const text = view.text();

  assert.ok(text.includes(t("en", "todo.summary", { open: 3, done: 2 })), text.slice(0, 400));
  const open = openPart(text);
  assert.ok(open.includes("Section 4.3 Homework"), "work that is not in was hidden");
  assert.ok(open.includes("Essay draft"), "a task the gradebook does not list was marked done");
  assert.ok(open.includes("Reading response") && open.includes(t("en", "todo.overdue")));
  assert.ok(!open.includes("Section 4.1 Homework") && !open.includes("Section 4.2 Homework"), "done work is in the open list");
  await view.unmount();
});

test("recognized tasks keep course selection in Edit and cancel preserves an existing override", async () => {
  const view = await mountTodo();
  try {
    await act(async () => view.calendar.addCourse("CSE 1010", "LAB"));
    const task = view.calendar.tasks.find((row) => row.title === "Essay draft")!;
    const course = view.calendar.courses[0];
    await act(async () => view.calendar.setTaskCourse(task.id, course.id));
    const card = view.checkbox(task.title).closest("article")!;
    assert.ok(!card.querySelector("select"), "unexpected inline picker");
    assert.ok(!card.textContent?.includes("Set course"));
    await view.click(card.querySelector("button[aria-expanded]"));
    await view.click(view.button("Edit task"));
    const picker = window.document.querySelector("dialog")!.querySelector("select")!;
    assert.equal(picker.value, course.id);
    picker.value = "";
    await act(async () => { picker.dispatchEvent(new window.Event("change", { bubbles: true })); });
    await view.click(card.querySelector('dialog button[aria-label="Cancel"]'));
    assert.equal(view.calendar.courseIdForTask(task.id), course.id);
    assert.ok(card.textContent?.includes("CSE 1010"));
  } finally { await view.unmount(); }
});

test("a missing course can be set directly without assigning other tasks or pinning the deadline", async () => {
  const view = await mountTodo({ extra: ["Loose task", "Another task"].map((title) => ({
    title, course: null, start: inDays(2), id: title,
  })) });
  try {
    const task = view.calendar.tasks.find((row) => row.title === "Loose task")!;
    const card = view.checkbox(task.title).closest("article")!;
    const set = [...card.querySelectorAll("button")].find((b) => b.textContent === "Set course");
    assert.ok(set);
    await view.click(set);
    const picker = window.document.querySelector("dialog")!.querySelector("select")!;
    picker.value = "__new";
    await act(async () => { picker.dispatchEvent(new window.Event("change", { bubbles: true })); });
    const input = window.document.querySelector('dialog input[aria-label="Course code"]')!;
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, "STAT 1000Q");
    await act(async () => { input.dispatchEvent(new window.Event("input", { bubbles: true })); });
    await view.click(view.button("Save"));
    assert.ok(card.textContent?.includes("STAT 1000Q"));
    assert.equal(view.calendar.courses[0].isDefault, false);
    assert.equal(view.calendar.courseLabelFor(view.calendar.tasks.find((row) => row.title === "Another task")!), null);
    assert.equal(restoreEventOverlay(window.localStorage).edits[task.id], undefined);
    assert.equal(view.calendar.courseIdForTask(task.id), view.calendar.courses[0].id);
  } finally { await view.unmount(); }
});

test("done work is kept apart, named for why it is done, and shown on request", async () => {
  const view = await mountTodo({ grades: GRADES });
  assert.ok(!view.text().includes(t("en", "badge.submitted")), "done work showed before it was asked for");

  await view.click(view.button(t("en", "todo.done", { count: 2 })));

  assert.ok(view.text().includes(t("en", "badge.submitted")));
  assert.ok(view.text().includes(t("en", "badge.graded")));
  assert.equal(view.calendar.doneLabelFor(view.calendar.tasks.find((x) => x.title === "Section 4.1 Homework")!.id), "submitted");
  assert.equal(view.calendar.doneLabelFor(view.calendar.tasks.find((x) => x.title === "Section 4.2 Homework")!.id), "graded");
  await view.unmount();
});

test("pressing the tick on work HuskyCT says is done reopens it, and it stays reopened", async () => {
  const view = await mountTodo({ grades: GRADES });
  const id = view.calendar.tasks.find((x) => x.title === "Section 4.1 Homework")!.id;
  await view.click(view.button(t("en", "todo.done", { count: 2 })));

  await view.click(view.checkbox("Section 4.1 Homework"));

  assert.ok(openPart(view.text()).includes("Section 4.1 Homework"), "a reopened task did not return to the list");
  assert.equal(view.calendar.doneIds.has(id), false);
  assert.deepEqual(JSON.parse(window.localStorage.getItem(REOPENED_STORAGE_KEY) ?? "[]"), [id]);
  await view.unmount();

  // A later visit still has it open.
  const again = await mountTodo({ grades: GRADES });
  assert.equal(again.calendar.doneIds.has(id), false);

  // Pressing it once more lets HuskyCT's word stand.
  await again.click(again.checkbox("Section 4.1 Homework"));
  assert.equal(again.calendar.doneIds.has(id), true);
  assert.equal(window.localStorage.getItem(REOPENED_STORAGE_KEY), null);
  await again.unmount();
});

test("a tick of the student's own still works for work the gradebook knows nothing about", async () => {
  const view = await mountTodo({ grades: GRADES });
  const id = view.calendar.tasks.find((x) => x.title === "Essay draft")!.id;

  await view.click(view.checkbox("Essay draft"));

  assert.equal(view.calendar.doneIds.has(id), true);
  assert.equal(view.calendar.doneLabelFor(id), "ticked");
  assert.ok(view.text().includes(t("en", "todo.summary", { open: 2, done: 3 })));
  await view.unmount();
});

test("grades that arrive while the page is open tick the work without a reload", async () => {
  const view = await mountTodo();
  assert.ok(view.text().includes(t("en", "todo.summary", { open: 5, done: 0 })));
  assert.ok(view.text().includes(t("en", "todo.noGradesHint")), "no hint about how to get work ticked");

  await act(async () => {
    await (await openGradesStore()).put(GRADES);
  });
  await settle(80);

  assert.ok(view.text().includes(t("en", "todo.summary", { open: 3, done: 2 })));
  assert.ok(view.text().includes(t("en", "todo.autoHint")));
  assert.ok(!view.text().includes(t("en", "todo.noGradesHint")));
  await view.unmount();
});

test("the course filter narrows the list to one course", async () => {
  const view = await mountTodo({ grades: GRADES });

  await view.click(view.button("SOCI 1501"));

  assert.ok(view.text().includes("Essay draft"));
  assert.ok(!view.text().includes("Section 4.3 Homework"));
  assert.ok(view.text().includes(t("en", "todo.summary", { open: 2, done: 0 })));
  await view.unmount();
});

test("work already handed in is not a reminder, even when it is due in hours", async () => {
  const soon = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
  const grades: GradesSnapshot = {
    ...GRADES,
    courses: [
      {
        ...GRADES.courses[0],
        items: [
          ...GRADES.courses[0].items,
          { id: "_8_1", title: "Quiz tonight", status: "1 attempt submitted", earned: null, possible: null, label: "Not graded" },
        ],
      },
    ],
  };
  const view = await mountTodo({
    grades,
    extra: [
      { id: "quizA", title: "Quiz tonight", course: "MATH 1070Q", start: soon(5) }, // handed in
      { id: "quizB", title: "Lab report", course: "SOCI 1501", start: soon(6) }, // not
    ],
  });

  assert.deepEqual(view.calendar.dueSoon.map((task) => task.title), ["Lab report"]);
  await view.unmount();
});

test("a course's HuskyCT colour, brought with the deadlines, colours its chip and its filter; others keep this app's own", async () => {
  const view = await mountTodo({ colors: { "MATH 1070Q": "#1e6ec8" } });

  const chips = [...view.container.querySelectorAll("[data-course-color]")].map((node) => [node.textContent, node.getAttribute("data-course-color")]);
  assert.ok(chips.length > 0, "no chip took its course's colour");
  assert.ok(chips.every(([text, color]) => String(text).startsWith("MATH 1070Q") && color === "#1e6ec8"), JSON.stringify(chips));
  assert.ok(view.text().includes("SOCI 1501"), "a course without a colour went missing");
  assert.equal(JSON.parse(window.localStorage.getItem("huskypilot.courseColors.v1") ?? "{}").MATH1070Q, "#1e6ec8", "the colour was not kept");
  await view.unmount();
});

test("a failed course write rolls back the accompanying rename and leaves the editor open", async () => {
  const view = await mountTodo();
  const storage = window.localStorage;
  const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
  try {
    const task = view.calendar.tasks.find((row) => row.title === "Essay draft")!;
    await view.click(view.checkbox(task.title).closest("article")!.querySelector("button[aria-expanded]"));
    await view.click(view.button("Edit task"));
    const dialog = window.document.querySelector("dialog")!;
    const picker = dialog.querySelector("select")!;
    picker.value = "__none";
    await act(async () => { picker.dispatchEvent(new window.Event("change", { bubbles: true })); });
    const title = dialog.querySelector("input")!;
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(title, "Renamed essay");
    await act(async () => { title.dispatchEvent(new window.Event("input", { bubbles: true })); });
    Object.defineProperty(window, "localStorage", { configurable: true, value: {
      getItem: storage.getItem.bind(storage), removeItem: storage.removeItem.bind(storage),
      setItem(key: string, value: string) {
        if (key === "huskypilot.courses.v1") throw new Error("Full");
        storage.setItem(key, value);
      },
    } });
    await view.click(view.button("Save"));
    assert.equal(dialog.querySelector('[role="alert"]')?.textContent, t("en", "errors.saveFailed"));
    assert.ok(view.checkbox(task.title));
    assert.equal(view.calendar.courseIdForTask(task.id), undefined);
    assert.equal(restoreEventOverlay(storage).edits[task.id], undefined);
  } finally {
    if (descriptor) Object.defineProperty(window, "localStorage", descriptor);
    else Reflect.deleteProperty(window, "localStorage");
    await view.unmount();
  }
});
