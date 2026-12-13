import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";

import { CHANGES_KEY, parseChanges, type ChangeEntry } from "../src/lib/changes.ts";
import { SEEN_ANNOUNCEMENTS_KEY, unseenAnnouncements } from "../src/lib/seen.ts";
import { ANNOUNCEMENTS_STORAGE_KEY, serializeAnnouncements, computeAnnouncementId, type Announcement } from "../src/lib/announcements.ts";
import { parseVersions, recordVersions, VERSIONS_CHANGED, VERSIONS_KEY } from "../src/lib/announcement-versions.ts";
import { EMPTY_COURSE_BOOK } from "../src/lib/courses.ts";
import { formatDate } from "../src/lib/format-date.ts";
import { t } from "../src/lib/i18n.ts";
import { buildSyncPayload } from "../src/lib/sync.ts";
import { deliverSync } from "./support/deliver.ts";
import { installDom } from "./support/dom.ts";

/**
 * The announcements page used the way a student uses it: a sync brings announcements, the rules find
 * what may be a to-do, the student confirms one, the announcement is changed by the teacher and synced
 * again, and the page asks the student to look before anything is moved. Run on the real providers
 * with the helper's own sync link as the way in. All text here is made up for the test.
 */
const dom = installDom();
const { createElement, act, Fragment, useEffect } = await import("react");
const { createRoot } = await import("react-dom/client");
const { CalendarProvider, useCalendar } = await import("../src/components/calendar-provider.tsx");
const { AiPlanProvider, useAiPlan } = await import("../src/components/ai-plan-provider.tsx");
const { AnnouncementsSection } = await import("../src/components/announcements-section.tsx");
const { TodoSection } = await import("../src/components/todo-section.tsx");

type Calendar = ReturnType<typeof useCalendar>;
const { window } = dom;

/** What an earlier reading of the announcements saved, as their first versions. */
function recordAnnouncementVersions(announcements: readonly Announcement[]) {
  window.localStorage.setItem(VERSIONS_KEY, JSON.stringify(recordVersions(parseVersions(window.localStorage.getItem(VERSIONS_KEY)), announcements, new Date())));
  window.dispatchEvent(new window.Event(VERSIONS_CHANGED));
}
after(() => dom.uninstall());
beforeEach(() => window.localStorage.clear());

const settle = (ms = 30) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))));

const POSTED = "10/5/26, 4:00 PM";
const announcement = (body: string, title = "Quiz 3 and Homework 5 (made-up demo)"): Announcement => ({
  id: computeAnnouncementId({ courseCode: "STAT 1000Q", title, posted: POSTED }),
  courseId: null,
  courseCode: "STAT 1000Q",
  title,
  body,
  posted: POSTED,
  announced: "2026-10-05T21:00:00.000Z",
});

async function mount(page: "announcements" | "todo" = "announcements", fetchImpl?: () => Promise<Response>, available = true, course?: string) {
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  let latest: Calendar | null = null;
  let plan: ReturnType<typeof useAiPlan> = null;
  function Probe() {
    latest = useCalendar();
    plan = useAiPlan();
    // What the app's shell does for every page: save each announcement as it arrives.
    const rows = latest.announcements;
    useEffect(() => recordAnnouncementVersions(rows), [rows]);
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () =>
    root.render(
      createElement(CalendarProvider, {
        initialNow: new Date(2026, 9, 6, 12, 0).toISOString(),
        children: createElement(AiPlanProvider, {
          wait: async () => {}, fetchImpl, available,
          children: createElement(Fragment, null, createElement(Probe), page === "announcements" ? createElement(AnnouncementsSection, { course }) : createElement(TodoSection)),
        }),
      }),
    ),
  );
  await settle();
  const view = {
    get calendar(): Calendar {
      return latest!;
    },
    get plan() {
      return plan!;
    },
    text: () => container.textContent ?? "",
    button: (label: string) => [...container.querySelectorAll("button")].find((b) => (b.textContent ?? "").includes(label)) as unknown as HTMLElement | undefined,
    buttons: (label: string) => [...container.querySelectorAll("button")].filter((b) => (b.textContent ?? "").includes(label)) as unknown as HTMLElement[],
    click: async (element: unknown) => {
      assert.ok(element, "nothing to click");
      await act(async () => (element as HTMLElement).click());
      await settle();
    },
    /** A sync that brings these announcements, as the helper's link does. */
    sync: async (list: Announcement[]) => {
      const incoming = (buildSyncPayload({ feeds: [], completedIds: [], courses: EMPTY_COURSE_BOOK, announcements: list }));
      await act(async () => void (await deliverSync(window, incoming)));
      await settle(50);
      await settle(50);
    },
    /** Opens every collapsed to-do panel, as the student does with the chevron. */
    expand: async () => {
      const heads = [...container.querySelectorAll("button[aria-expanded=false]")].filter((b) => (b.textContent ?? "").includes(t("en", "ann.panelTitle", { count: 0 }).split("(")[0]));
      for (const head of heads) await act(async () => (head as unknown as HTMLElement).click());
      await settle();
    },
    unmount: () => act(async () => root.unmount()),
  };
  return view;
}

const BODY = "Quiz 3 is due Friday, October 9 at 11:59 PM. Homework 5 is due next class. Welcome to the course.";
const customTitles = (view: Awaited<ReturnType<typeof mount>>) => view.calendar.tasks.filter((task) => task.id.startsWith("custom-")).map((task) => task.title);

const quiz = { title: "Quiz 3", date: "2026-10-09", time: "23:59", kind: "quiz", evidence: BODY.split(".")[0], source: 1 };
const homework = { title: "HW 5", date: null, time: null, kind: "assignment", evidence: "Homework 5 is due next class.", source: 1 };
const recent = (body = BODY) => ({ ...announcement(body), announced: new Date().toISOString() });
const panel = t("en", "ann.panelTitle", { count: 2 });

test("a queued announcement has just one review path, then shows its own AI count without a rule badge", async () => {
  let finish!: (value: Response) => void;
  const view = await mount("announcements", async () => new Promise((resolve) => { finish = resolve; }));
  try {
    await view.sync([recent()]);
    await act(async () => view.plan.enable());
    await settle();
    assert.ok(!view.text().includes(panel), "the queued announcement still offered the rules");
    assert.match(view.text(), /Waiting for AI/);
    await act(async () => { finish(Response.json({ items: [quiz, homework] })); });
    await settle();
    assert.equal(view.plan.pending.length, 2);
    assert.match(view.text(), /Review in To-do \(2\)/);
    assert.ok(!view.text().includes(t("en", "ann.toConfirm", { count: 2 })));
    assert.ok(window.document.querySelector('a[href="/tasks#ai-plan-heading"]'));
  } finally { await view.unmount(); }
});

test("a rule addition and dismissal suppress just the corresponding AI suggestions, even after reload", async () => {
  let requests = 0;
  const read = async () => { requests++; return Response.json({ items: [quiz, homework,
    { ...quiz, title: "Quiz 30", evidence: "Quiz 30 is also due." }] }); };
  const view = await mount("announcements", read);
  try {
    await view.sync([recent()]);
    await view.expand();
    await view.click(view.button(t("en", "ann.add")));
    await view.click(view.button(t("en", "ann.dismiss")));
    await act(async () => view.plan.enable());
    await settle();
    assert.deepEqual(view.plan.pending.map((item) => item.title), ["Quiz 30"]);
    assert.equal(requests, 1);
  } finally { await view.unmount(); }
  const later = await mount("announcements", read);
  try {
    assert.deepEqual(later.plan.pending.map((item) => item.title), ["Quiz 30"]);
    assert.equal(requests, 1);
  } finally { await later.unmount(); }
});

test("AI additions and ignored rows reach the offline list, and a teacher edit leaves the original task alone", async () => {
  const view = await mount("announcements", async () => Response.json({ items: [quiz, homework] }));
  try {
    await view.sync([recent()]);
    await act(async () => view.plan.enable());
    await settle();
    const [first, second] = view.plan.pending;
    await act(async () => assert.ok(view.plan.resolve([{ id: first.id, day: first.date }], [second.id])));
    assert.equal(view.plan.pending.length, 0);
    assert.deepEqual(customTitles(view), ["Quiz 3"]);
    await act(async () => view.plan.disable());
    await view.expand();
    assert.ok(view.text().includes(t("en", "ann.added", { title: "Quiz 3" })));
    assert.ok(view.text().includes(t("en", "ann.dismissedCount", { count: 1 })));
    assert.equal(view.buttons(t("en", "ann.addNoDay")).length, 0);
    await view.sync([recent(BODY.replace("Friday, October 9", "Monday, October 12"))]);
    assert.ok(view.text().includes(t("en", "ann.noticeNothingChanged")));
    assert.equal(new Date(view.calendar.tasks.find((task) => task.title === "Quiz 3")!.start).getDate(), 9);
  } finally { await view.unmount(); }
});

test("a missing provider or failed reading leaves rules usable and never claims to be queued", async () => {
  for (const available of [false, true]) {
    let requests = 0;
    const view = await mount("announcements", async () => { requests++; return Response.json({ problem: "unavailable" }, { status: 503 }); }, available);
    try {
      await view.sync([recent()]);
      await act(async () => view.plan.enable());
      await settle();
      assert.equal(requests, available ? 1 : 0);
      assert.ok(view.text().includes(panel));
      assert.doesNotMatch(view.text(), /Waiting for AI/);
    } finally { await view.unmount(); window.localStorage.clear(); }
  }
});

test("a read with no dates clears the rule filter, but a fresh edit falls back to the rules on failure", async () => {
  let requests = 0;
  const view = await mount("announcements", async () => {
    requests++;
    return requests === 1 ? Response.json({ items: [] }) : Response.json({ problem: "failed" }, { status: 500 });
  });
  try {
    await view.sync([recent()]);
    await act(async () => view.plan.enable());
    await settle();
    assert.ok(view.text().includes(t("en", "ann.aiRead")));
    assert.ok(!view.text().includes(panel));
    await view.click(view.button(t("en", "ann.filter.actions")));
    assert.ok(view.text().includes(t("en", "ann.filter.none")));
    await view.click(view.button(t("en", "ann.filter.clear")));
    await view.sync([recent(BODY.replace("Friday, October 9", "Monday, October 12"))]);
    assert.ok(view.text().includes(t("en", "ann.aiQueued")));
    await act(async () => view.plan.checkNow());
    await settle();
    assert.ok(view.text().includes(panel));
    assert.equal(requests, 2);
  } finally { await view.unmount(); }
});

test("an ignored AI date can be restored explicitly when the student returns to rules", async () => {
  const view = await mount("announcements", async () => Response.json({ items: [quiz, homework] }));
  try {
    await view.sync([recent()]);
    await act(async () => view.plan.enable());
    await settle();
    const [first, second] = view.plan.pending;
    await act(async () => assert.ok(view.plan.resolve([{ id: second.id, day: null }], [first.id])));
    await act(async () => view.plan.disable());
    await view.expand();
    assert.equal(view.plan.undated.length, 1);
    assert.ok(view.text().includes(t("en", "ann.added", { title: "HW 5" })));
    await view.click(view.button(t("en", "ann.dismissedCount", { count: 1 })));
    await view.click(view.button(t("en", "ann.restore")));
    assert.ok(view.button(t("en", "ann.add")));
    assert.equal(view.buttons(t("en", "ann.addNoDay")).length, 0);
  } finally { await view.unmount(); }
});

test("an announcement outside the lookback stays local and cannot be hidden by an unrelated read", async () => {
  let requests = 0;
  const view = await mount("announcements", async () => { requests++; return Response.json({ items: [] }); });
  try {
    await view.sync([{ ...announcement(BODY), announced: "2001-01-01T00:00:00Z" }]);
    await act(async () => view.plan.enable());
    await settle();
    assert.ok(view.text().includes(panel));
    assert.equal(requests, 0);
  } finally { await view.unmount(); }
});

test("a rescheduled AI task offers a move on the same task instead of a second addition", async () => {
  let calls = 0;
  const view = await mount("announcements", async () => Response.json({
    items: [++calls === 1 ? quiz : { ...quiz, date: "2026-10-12" }],
  }));
  try {
    await view.sync([recent()]);
    await act(async () => view.plan.enable());
    await settle();
    const [entry] = view.plan.pending;
    await act(async () => assert.ok(view.plan.resolve([{ id: entry.id, day: entry.date }], [])));
    await view.sync([recent(BODY.replace("Friday, October 9", "Monday, October 12"))]);
    await act(async () => view.plan.checkNow());
    await settle();
    assert.equal(calls, 2);
    assert.equal(view.plan.pending.length, 0);
    const original = view.calendar.tasks.find((item) => item.title === "Quiz 3")!;
    assert.equal(new Date(original.start).getDate(), 9);
    await view.click(view.button(t("en", "ann.moveTo", { day: "2026/10/12 Mon" })));
    assert.equal(new Date(view.calendar.tasks.find((item) => item.id === original.id)!.start).getDate(), 12);
    assert.deepEqual(customTitles(view), ["Quiz 3"]);
    assert.equal(view.plan.pending.length, 0);
  } finally { await view.unmount(); }
});

test("an API timestamp displays as the reader's normal local date and time", async () => {
  const view = await mount();
  const posted = "2026-10-05T20:00:00.000Z";
  try {
    await view.sync([{ ...announcement("Welcome to the course."), posted }]);
    assert.ok(view.text().includes(formatDate(new Date(posted), "en", { time: true })), view.text());
    assert.ok(!view.text().includes(posted), "the raw API timestamp appeared on the page");
  } finally {
    await view.unmount();
  }
});

test("what the rules find is shown with its sentence and why, and nothing is added until the student says so", async () => {
  const view = await mount();
  await view.sync([announcement(BODY)]);

  assert.ok(view.text().includes(t("en", "ann.panelTitle", { count: 2 })), view.text());
  assert.ok(!view.text().includes(t("en", "ann.panelNote")), "the panel starts open");
  await view.expand();
  assert.ok(view.text().includes("Quiz 3 is due Friday, October 9 at 11:59 PM."), "the sentence it came from is not shown");
  assert.ok(view.text().includes(t("en", "annBasis.year-from-posting")), "the reason for the year is not shown");
  assert.ok(view.text().includes(t("en", "annBasis.no-date")), "the reason there is no day is not shown");
  assert.ok(view.text().includes(t("en", "ann.check")), "the one with no day is not marked to check");
  assert.deepEqual(customTitles(view), [], "something was added before the student asked");
  await view.unmount();
});

test("adding one makes a to-do on that day, remembers it, and a second sync of the same text makes nothing twice", async () => {
  const view = await mount();
  await view.sync([announcement(BODY)]);
  await view.expand();

  await view.click(view.button(t("en", "ann.add")));
  assert.deepEqual(customTitles(view), ["Quiz 3"]);
  const quiz = view.calendar.tasks.find((task) => task.title === "Quiz 3")!;
  assert.equal(quiz.allDay, false);
  assert.equal(new Date(quiz.start).getDate(), 9);
  assert.ok(view.text().includes(t("en", "ann.added", { title: "Quiz 3" })));

  // The same announcement arrives again: no new candidate to add, no second task, no second version.
  await view.sync([announcement(BODY)]);
  await view.expand();
  assert.equal(view.buttons(t("en", "ann.add")).length, 0, "the added one is offered again");
  assert.deepEqual(customTitles(view), ["Quiz 3"]);
  const versions = JSON.parse(window.localStorage.getItem("huskypilot.announcementVersions.v1") ?? "{}");
  assert.equal(Object.values(versions as Record<string, unknown[]>)[0].length, 1);
  await view.unmount();
});

test("a sentence with no day can be added without one, and turned down, and brought back", async () => {
  const view = await mount();
  await view.sync([announcement(BODY)]);
  await view.expand();

  await view.click(view.button(t("en", "ann.addNoDay")));
  assert.deepEqual(view.plan.undated.map((todo) => todo.title), ["Homework 5"]);

  await view.click(view.button(t("en", "ann.dismiss")));
  assert.ok(view.text().includes(t("en", "ann.dismissedCount", { count: 1 })));
  await view.click(view.button(t("en", "ann.dismissedCount", { count: 1 })));
  await view.click(view.button(t("en", "ann.restore")));
  assert.ok(view.buttons(t("en", "ann.add")).length + view.buttons(t("en", "ann.addNoDay")).length > 0, "the turned down one did not come back");
  await view.unmount();
});

test("when the teacher moves the day, the page shows the change and asks about the to-do, and the student's own edits are kept", async () => {
  const view = await mount();
  await view.sync([announcement(BODY)]);
  await view.expand();
  await view.click(view.button(t("en", "ann.add")));
  const quiz = view.calendar.tasks.find((task) => task.title === "Quiz 3")!;
  // The student renames it.
  await act(async () => view.calendar.editEvent(quiz.id, { title: "Quiz 3 (bring calculator)" }));

  await view.sync([announcement(BODY.replace("Friday, October 9", "Monday, October 12"))]);
  await view.expand();

  assert.ok(view.text().includes(t("en", "ann.changedHeading")));
  assert.ok(view.text().includes(t("en", "ann.datesRemoved", { days: "2026/10/09 Fri" })), view.text());
  assert.ok(view.text().includes(t("en", "ann.datesAdded", { days: "2026/10/12 Mon" })));
  assert.ok(view.text().includes(t("en", "ann.noticeNothingChanged")));
  // Nothing was moved on its own.
  assert.equal(new Date(view.calendar.tasks.find((task) => task.id === quiz.id)!.start).getDate(), 9);

  await view.click(view.button(t("en", "ann.moveTo", { day: "2026/10/12 Mon" })));
  const moved = view.calendar.tasks.find((task) => task.id === quiz.id)!;
  assert.equal(new Date(moved.start).getDate(), 12);
  assert.equal(new Date(moved.start).getHours(), 23, "the time was lost");
  assert.equal(moved.title, "Quiz 3 (bring calculator)", "the student's rename was overwritten");
  assert.equal(view.buttons(t("en", "ann.moveTo", { day: "2026/10/12 Mon" })).length, 0, "it asked again after it was done");
  await view.unmount();
});

test("the to-do page says when to-dos made from announcements may be out of date, and the changed ones can be picked out", async () => {
  const view = await mount();
  await view.sync([announcement(BODY)]);
  await view.expand();
  await view.click(view.button(t("en", "ann.add")));
  await view.sync([announcement(BODY.replace("Friday, October 9", "Monday, October 12"))]);
  await view.expand();
  assert.ok(view.text().includes(t("en", "ann.filter.changed") + " (1)"));
  await view.unmount();

  const todo = await mount("todo");
  assert.ok(todo.text().includes(t("en", "ann.stale", { count: 1 })), todo.text());
  await todo.unmount();
});

test("the filters narrow the list and say when nothing is left", async () => {
  const view = await mount();
  await view.sync([announcement(BODY), announcement("Welcome to the course.", "Hello (made-up demo)")]);
  await view.expand();
  assert.ok(view.text().includes(t("en", "announcements.count", { count: 2 })));

  await view.click(view.button(t("en", "ann.filter.changed")));
  assert.ok(view.text().includes(t("en", "ann.filter.none")));
  await view.click(view.button(t("en", "ann.filter.clear")));
  await view.click(view.button(t("en", "ann.filter.actions")));
  assert.ok(view.text().includes(t("en", "announcements.count", { count: 1 })));
  await view.unmount();
});

test("an announcement the rules cannot make anything of is still read whole, and its link works", async () => {
  const view = await mount();
  const odd = "Das ist ein Test 🎓 ✨ " + "wörter ".repeat(40) + "Mehr: https://example.com/info.";
  await view.sync([announcement(odd, "Nur Text (made-up demo)")]);
  await view.expand();
  assert.ok(view.text().includes("🎓"));
  assert.ok(!view.text().includes(t("en", "ann.panelTitle", { count: 0 })));
  const link = [...window.document.querySelectorAll("a")].find((a) => (a.getAttribute("href") ?? "").startsWith("https://example.com/info"));
  assert.ok(link, "the address in the text is not a link");
  await view.unmount();
});

test("leaving a course reads only the rendered announcements and their displayed revisions", async () => {
  const storage = window.localStorage;
  const list = Array.from({ length: 14 }, (_, i) => ({
    ...announcement("See notes.", "Notice " + i), id: "a" + i,
    courseCode: i === 0 ? "MATH 1070Q" : "STAT 1000Q",
    posted: new Date(Date.now() - i * 60000).toISOString(),
  }));
  storage.setItem(ANNOUNCEMENTS_STORAGE_KEY, serializeAnnouncements(list));
  storage.setItem(SEEN_ANNOUNCEMENTS_KEY, "2026-10-01T00:00:00Z");
  const change = (id: string, ref: string, kind: ChangeEntry["kind"]): ChangeEntry => ({
    id, at: new Date().toISOString(), title: id, kind, courseCode: list.find((a) => a.id === ref)!.courseCode,
    read: false, ref: { page: "/announcements", id: ref },
  });
  const entries = [change("other", "a0", "announcement-new"), change("first", "a1", "announcement-new"),
    change("edited", "a1", "announcement-edited"), change("collapsed", "a13", "announcement-new")];
  const seed = () => storage.setItem(CHANGES_KEY, JSON.stringify({ version: 1, entries, baselines: [] }));
  seed();
  const view = await mount("announcements", undefined, false, "STAT 1000Q");
  assert.ok(view.text().includes("Notice 1"));
  assert.ok(!view.text().includes("Notice 0") && !view.text().includes("Notice 13"));
  entries.push(change("newer", "a1", "announcement-edited"));
  seed(); // The change log refreshes, but this tab still shows the previous announcement body.
  await act(async () => { window.dispatchEvent(new window.Event("storage")); });
  await view.unmount();
  const saved = parseChanges(storage.getItem(CHANGES_KEY));
  assert.deepEqual(saved.entries.filter((row) => row.read).map((row) => row.id).sort(), ["edited", "first"]);
  const raw = storage.getItem(SEEN_ANNOUNCEMENTS_KEY);
  assert.deepEqual([...unseenAnnouncements(list, raw)], ["a0", "a13"]);
  const reopened = await mount("announcements", undefined, false, "STAT 1000Q");
  assert.ok(reopened.text().includes(t("en", "seen.new")), "the later edit has its own unread badge");
  await reopened.unmount();
  assert.equal(parseChanges(storage.getItem(CHANGES_KEY)).entries.find((row) => row.id === "newer")?.read, true);
});

test("example announcements never advance a real baseline", async () => {
  window.localStorage.setItem(SEEN_ANNOUNCEMENTS_KEY, POSTED);
  const view = await mount();
  await view.unmount();
  assert.equal(window.localStorage.getItem(SEEN_ANNOUNCEMENTS_KEY), POSTED);
});
