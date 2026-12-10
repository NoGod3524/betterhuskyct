import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";

import type { CalendarTask } from "../src/lib/calendar-types.ts";
import { COURSE_WORKSPACE_KEY } from "../src/lib/course-workspace.ts";
import type { GradesSnapshot } from "../src/lib/grades.ts";
import { LOCALE_STORAGE_KEY, t } from "../src/lib/i18n.ts";
import type { MaterialsIndex } from "../src/lib/materials.ts";
import { saveSubscriptions } from "../src/lib/subscriptions.ts";
import { installDom } from "./support/dom.ts";

const dom = installDom("http://localhost/courses");
const { window } = dom;
const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { CalendarProvider } = await import("../src/components/calendar-provider.tsx");
const { CoursesSection } = await import("../src/components/courses-section.tsx");
after(() => dom.uninstall());
beforeEach(() => window.localStorage.clear());

const at = "2026-09-20T16:00:00.000Z";
const gradebook: GradesSnapshot = { version: 1, term: "Fall 2026", takenAt: at, courses: [
  { id: "_12_1", code: "ECON 1201", term: "Spring 2027", items: [] },
  { id: "_11_1", code: "MATH 1070Q", items: [{ id: "_99_1", title: "Quiz", earned: 9, possible: 10, label: null, status: null }] },
] };
const resources: MaterialsIndex = { version: 1, term: "Fall 2026", updatedAt: at, courses: [{
  id: "_11_1", code: "MATH 1070Q", files: [{ key: "folder:A/Syllabus.pdf", title: "Syllabus.pdf", path: ["Start here"] }], links: [], tools: [],
}] };

function saveDeadline() {
  const event: CalendarTask = {
    id: "worksheet", title: "Worksheet 1", course: "MATH 1070Q", start: new Date(Date.now() + 86_400_000).toISOString(),
    dateKey: null, end: null, allDay: false, location: null,
  };
  saveSubscriptions(window.localStorage, [{ id: "math", name: "Math calendar", courseId: null, url: null, importedAt: at, lastError: null, events: [event] }]);
}

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 35)); });

async function mount(readGrades = async (): Promise<GradesSnapshot | null> => gradebook, readMaterials = async (): Promise<MaterialsIndex | null> => resources) {
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(CalendarProvider, {
    initialNow: new Date().toISOString(), children: createElement(CoursesSection, { readGrades, readMaterials }),
  })));
  await settle();
  return {
    container,
    text: () => container.textContent ?? "",
    headings: () => [...container.querySelectorAll("article h3")].map((heading) => heading.textContent),
    links: () => [...container.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href")),
    click: async (selector: string) => {
      const button = container.querySelector(selector);
      assert.ok(button);
      await act(async () => (button as unknown as HTMLButtonElement).click());
    },
    setInput: async (selector: string, value: string) => {
      const input = container.querySelector(selector);
      assert.ok(input instanceof window.HTMLInputElement);
      const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      assert.ok(set);
      await act(async () => {
        set.call(input, value);
        input.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
    },
    select: async (selector: string, value: string) => {
      const select = container.querySelector(selector);
      assert.ok(select instanceof window.HTMLSelectElement);
      await act(async () => {
        select.value = value;
        select.dispatchEvent(new window.Event("change", { bubbles: true }));
      });
    },
    unmount: () => act(async () => { root.unmount(); container.remove(); }),
  };
}

test("the Courses view links exact grades and syllabi and shows imported deadlines", async () => {
  saveDeadline();
  const view = await mount();
  assert.deepEqual(view.headings(), ["ECON 1201", "MATH 1070Q"]);
  assert.ok(view.text().includes("Worksheet 1"));
  assert.ok(view.text().includes("90% of graded points so far"));
  assert.ok(view.links().includes("/grades#course=_11_1"));
  assert.ok(view.links().includes("/materials#course=_11_1&section=syllabus"));
  await view.unmount();
});

test("pins persist on remount and the pinned filter hides the other courses", async () => {
  const view = await mount();
  await view.click('button[aria-label="Pin MATH 1070Q"]');
  assert.equal(view.container.querySelector('button[aria-label="Unpin MATH 1070Q"]')?.getAttribute("aria-pressed"), "true");
  await view.select("#course-scope", "pinned");
  assert.deepEqual(view.headings(), ["MATH 1070Q"]);
  await view.unmount();
  const restored = await mount();
  assert.ok(restored.container.querySelector('button[aria-label="Unpin MATH 1070Q"]'));
  await restored.unmount();
});

test("search and term filters compose and the reset restores the full list", async () => {
  const view = await mount();
  await view.setInput("input[type=search]", "math1070q");
  assert.deepEqual(view.headings(), ["MATH 1070Q"]);
  await view.select("#course-term-filter", "term:spring 2027");
  assert.deepEqual(view.headings(), []);
  assert.ok(view.text().includes(t("en", "courses.noMatches")));
  const reset = Array.from(view.container.querySelectorAll("button")).find((button) => button.textContent === t("en", "courses.resetFilters"));
  assert.ok(reset);
  await act(async () => reset.click());
  assert.equal(view.headings().length, 2);
  await view.unmount();
});

test("a custom term moves a course and is kept separately from the source record", async () => {
  const view = await mount();
  const cards = [...view.container.querySelectorAll("article")];
  const math = cards.find((card) => card.textContent?.includes("MATH 1070Q"));
  assert.ok(math);
  const input = math.querySelector('input[name="term"]');
  const form = math.querySelector("form");
  assert.ok(input instanceof window.HTMLInputElement);
  assert.ok(form);
  await act(async () => {
    input.value = "  Winter   2027 ";
    form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  });
  assert.ok(view.container.querySelector('section[aria-label="Winter 2027"]')?.textContent?.includes("MATH 1070Q"));
  assert.ok(window.localStorage.getItem(COURSE_WORKSPACE_KEY)?.includes("Winter 2027"));
  assert.equal(gradebook.term, "Fall 2026");
  await view.unmount();
});

test("Chinese course controls localize while a failed source leaves the readable gradebooks visible", async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN");
  const view = await mount(undefined, async () => { throw new Error("Unavailable index"); });
  assert.ok(view.text().includes(t("zh-CN", "courses.search")));
  assert.ok(view.text().includes(t("zh-CN", "courses.sourcesUnavailable")));
  assert.ok(view.headings().includes("MATH 1070Q"));
  await view.unmount();
});

test("an older course read cannot replace the latest focus refresh", async () => {
  const older = Promise.withResolvers<GradesSnapshot | null>();
  let calls = 0;
  const newest = { ...gradebook, courses: [gradebook.courses[0]] };
  const view = await mount(() => ++calls === 1 ? older.promise : Promise.resolve(newest));
  assert.ok(view.text().includes(t("en", "common.loading")));
  await act(async () => window.dispatchEvent(new window.Event("focus")));
  await settle();
  assert.ok(view.headings().includes("ECON 1201"));
  await act(async () => { older.resolve(gradebook); });
  assert.equal(view.text().includes("graded points so far"), false);
  await view.unmount();
});

test("an empty course library points to calendar and helper setup", async () => {
  const view = await mount(async () => null, async () => null);
  assert.ok(view.text().includes(t("en", "courses.empty")));
  assert.ok(view.links().includes("/calendar"));
  assert.ok(view.links().includes("/helper"));
  await view.unmount();
});
