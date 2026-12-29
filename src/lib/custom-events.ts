import { legacyDaysOff } from "./ai-plan.ts";
import { CUSTOM_EVENT_PREFIX as ID_PREFIX, isCustomEventId, type CalendarTask } from "./calendar-types.ts";
import { localDay } from "./date-utils.ts";
import { isRecord } from "./is-record.ts";

/**
 * Events the student added on the calendar page itself — office hours, a
 * study group, a reminder HuskyCT never carried. Not a correction of
 * anything imported, so they live apart from `event-overlay.ts` and are
 * never touched by reverting it.
 */
export type CustomEvent = CalendarTask & { note: string | null };

export const CUSTOM_EVENTS_STORAGE_KEY = "huskypilot.customEvents.v1";
export const MAX_CUSTOM_EVENTS = 500;

export { isCustomEventId };

function isValidDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function parseCustomEvent(value: unknown): CustomEvent | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || !isCustomEventId(value.id)) return null;
  if (typeof value.title !== "string" || !value.title.trim()) return null;
  if (!isValidDateString(value.start)) return null;
  if (value.end !== null && !isValidDateString(value.end)) return null;
  if (typeof value.allDay !== "boolean") return null;
  if (value.course !== null && typeof value.course !== "string") return null;
  if (value.location !== null && typeof value.location !== "string") return null;
  if (value.note !== null && typeof value.note !== "string") return null;
  if (typeof value.dateKey !== "string" && value.dateKey !== null) return null;

  return {
    id: value.id,
    title: value.title,
    course: value.course as string | null,
    ...(typeof value.sourceCourseId === "string" && /^_\d+_\d+$/.test(value.sourceCourseId) ? { sourceCourseId: value.sourceCourseId } : {}),
    start: value.start,
    dateKey: value.dateKey,
    end: value.end as string | null,
    allDay: value.allDay,
    location: value.location as string | null,
    kind: value.kind === "no-class" ? "no-class" : "assignment",
    note: value.note as string | null,
  };
}

export function restoreCustomEvents(storage: Storage): CustomEvent[] {
  try {
    const raw = storage.getItem(CUSTOM_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const events = parsed.slice(0, MAX_CUSTOM_EVENTS).flatMap((entry) => {
      const event = parseCustomEvent(entry);
      return event ? [event] : [];
    });
    // Older versions saved every accepted date as an assignment. Recover a day off only
    // when the original suggestion and the student's acceptance still identify this event.
    if (events.some((event) => event.kind === "assignment" && event.id.startsWith(ID_PREFIX + "ai-"))) {
      const daysOff = legacyDaysOff(storage);
      for (const event of events) if (daysOff.has(event.id.slice(ID_PREFIX.length))) event.kind = "no-class";
    }
    return events;
  } catch {
    return [];
  }
}

export function saveCustomEvents(storage: Pick<Storage, "setItem">, events: CustomEvent[]): void {
  storage.setItem(CUSTOM_EVENTS_STORAGE_KEY, JSON.stringify(events.slice(0, MAX_CUSTOM_EVENTS)));
}

export function createCustomEventId(): string {
  return ID_PREFIX + (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
}

export type CustomEventInput = {
  kind?: "assignment" | "no-class";
  sourceCourseId?: string;
  /** Stable identity for an automated addition that may be retried. */
  id?: string;
  title: string;
  course: string | null;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  note: string | null;
};

/**
 * The local calendar day `start` falls on. The calendar page passes local
 * midnight as a UTC ISO string, so slicing the string would land a day early
 * anywhere ahead of UTC; `taskDate` reads the key back as a local date too.
 */
const localDateKey = (start: string) => localDay(new Date(start));

export function buildCustomEvent(input: CustomEventInput): CustomEvent {
  if (input.id !== undefined && (!isCustomEventId(input.id) || input.id.length <= ID_PREFIX.length)) {
    throw new Error("Invalid custom event id.");
  }
  return {
    id: input.id ?? createCustomEventId(),
    title: input.title,
    course: input.course,
    ...(input.sourceCourseId && /^_\d+_\d+$/.test(input.sourceCourseId) ? { sourceCourseId: input.sourceCourseId } : {}),
    start: input.start,
    dateKey: input.allDay ? localDateKey(input.start) : null,
    end: input.end,
    allDay: input.allDay,
    location: input.location,
    kind: input.kind ?? "assignment",
    note: input.note,
  };
}

export function editCustomEvent(events: CustomEvent[], id: string, patch: Partial<CustomEventInput>): CustomEvent[] {
  return events.map((event) => {
    if (event.id !== id) return event;
    const start = patch.start ?? event.start;
    const allDay = patch.allDay ?? event.allDay;
    return {
      ...event,
      title: patch.title ?? event.title,
      course: patch.course !== undefined ? patch.course : event.course,
      start,
      // A note saved in a different time zone must not move an all-day event.
      dateKey: !allDay ? null : event.allDay && patch.start === undefined ? event.dateKey : localDateKey(start),
      end: patch.end !== undefined ? patch.end : event.end,
      allDay,
      location: patch.location !== undefined ? patch.location : event.location,
      note: patch.note !== undefined ? patch.note : event.note,
    };
  });
}

export function removeCustomEvent(events: CustomEvent[], id: string): CustomEvent[] {
  return events.filter((event) => event.id !== id);
}
