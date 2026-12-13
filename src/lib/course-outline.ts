import type { Announcement } from "./announcements.ts";
import type { CalendarTask } from "./calendar-types.ts";
import { courseKey } from "./course-key.ts";
import { huskyctCourseUrl, type MaterialsCourse } from "./materials.ts";

type Sources = {
  subscriptions?: readonly { events: readonly Pick<CalendarTask, "course" | "sourceCourseId">[] }[];
  announcements?: readonly Pick<Announcement, "courseCode" | "sourceCourseId">[];
  /** Course rows from grades, the materials directory and the latest sync report. */
  courses?: readonly Pick<MaterialsCourse, "code" | "id">[];
  demoCodes?: readonly (string | undefined)[];
};

export type CourseOutlineLookup = (code: string | null | undefined, sourceCourseId?: string) => string | null;

/** Index original labels, including hidden and completed work. Local overrides never reassign a source ID. */
export function courseOutlineLookup({ subscriptions, announcements, courses, demoCodes }: Sources): CourseOutlineLookup {
  const byCode = new Map<string, string | null>();
  function add(code: string | null, id?: string) {
    const key = courseKey(code);
    const url = id && huskyctCourseUrl({ id });
    if (!key || !url) return;
    // Once a lecture and lab disagree, later copies of either cannot break the tie.
    if (!byCode.has(key)) byCode.set(key, url);
    else if (byCode.get(key) !== url) byCode.set(key, null);
  }
  for (const feed of subscriptions ?? []) {
    for (const task of feed.events) add(task.course, task.sourceCourseId);
  }
  for (const item of announcements ?? []) add(item.courseCode, item.sourceCourseId);
  for (const course of courses ?? []) add(course.code, course.id);
  for (const code of demoCodes ?? []) {
    const key = courseKey(code);
    if (key) byCode.delete(key);
  }

  return (code, sourceCourseId) => {
    if (sourceCourseId !== undefined) return huskyctCourseUrl({ id: sourceCourseId });
    const key = courseKey(code);
    return key ? byCode.get(key) ?? null : null;
  };
}
