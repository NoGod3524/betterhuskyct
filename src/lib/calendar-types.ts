/** The feed supplies classes and assignments. A syllabus can also cancel a class. */
export type TaskKind = "class" | "assignment" | "no-class";

export const CUSTOM_EVENT_PREFIX = "custom-";

export function isCustomEventId(id: string): boolean {
  return id.startsWith(CUSTOM_EVENT_PREFIX);
}

export type CalendarTask = {
  id: string;
  title: string;
  course: string | null;
  start: string;
  dateKey: string | null;
  end: string | null;
  allDay: boolean;
  location: string | null;
  /** HuskyCT's course identity, independent of a student's local course labels. */
  sourceCourseId?: string;
  /** When this task was actually read, rather than when a retained basket was sent. */
  observedAt?: string;
  /** Absent on older saved payloads, and on feeds that are not Blackboard. */
  kind?: TaskKind | null;
};

/**
 * Whether this entry is something you have to hand in, rather than somewhere you
 * have to be.
 *
 * A lecture has a time and a room, but nothing is due at it and nobody ticks it
 * off. Counting lectures as deadlines inflates every "N due" on the page and
 * puts a plan row on a class you were going to attend anyway — so schedule
 * entries stay in the day list and out of everything that says "due".
 *
 * Feeds that are not Blackboard leave `kind` unset, and those entries are taken
 * at face value: an iCalendar event with no marker is a deadline.
 */
export function isDeadline(task: CalendarTask): boolean {
  return task.kind !== "class" && task.kind !== "no-class";
}

/** Retain a stable source identity across deadline moves. Older calendar IDs can repeat by title. */
export function eventUid(event: CalendarTask): string {
  if (event.id.startsWith("huskyct-due-")) return event.id;
  const suffix = ":" + event.start;
  return event.id.endsWith(suffix) && event.id.length > suffix.length ? event.id.slice(0, -suffix.length) : event.id;
}

export type TaskGroup = {
  key: "today" | "tomorrow" | "week";
  title: string;
  dateLabel: string;
  accentClass: string;
  tasks: CalendarTask[];
};
