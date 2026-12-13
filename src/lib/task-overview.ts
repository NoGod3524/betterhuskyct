import type { CalendarTask } from "./calendar-types.ts";
import { addDays, localDay, startOfLocalDay, taskDate } from "./date-utils.ts";
import type { Todo } from "./todo.ts";

export type DueDay = { key: string; date: Date; tasks: CalendarTask[] };

/** Reuse the course-filtered list's eligibility and due order, including all-day deadlines. */
export function dueWeek(open: Todo["open"], now: Date): DueDay[] {
  const start = startOfLocalDay(now);
  const days = Array.from({ length: 7 }, (_, index): DueDay => {
    const date = addDays(start, index);
    return { date, key: localDay(date), tasks: [] };
  });
  const byDate = new Map(days.map((day) => [day.key, day.tasks]));
  for (const group of [open.today, open.tomorrow, open.week]) {
    for (const task of group) byDate.get(localDay(taskDate(task)))?.push(task);
  }
  return days;
}
