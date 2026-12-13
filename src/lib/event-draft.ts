import type { CalendarTask } from "./calendar-types.ts";
import { localDay } from "./date-utils.ts";
import type { EventEdit } from "./event-overlay.ts";

const pad = (value: number) => String(value).padStart(2, "0");
export const toTimeInput = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
export function localInstant(dateInput: string, timeInput: string): string {
  const [year, month, day] = dateInput.split("-").map(Number);
  const [hour, minute] = (timeInput || "00:00").split(":").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1, hour || 0, minute || 0).toISOString();
}

type Draft = {
  title: string;
  course: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  note: string;
};

/** Reject missing fields and local times skipped by a daylight-saving transition. */
export function validDraftTime(draft: Draft): boolean {
  if (!draft.date) return false;
  if (draft.allDay) return true;
  const exists = (time: string) => {
    const instant = new Date(`${draft.date}T${time}`);
    return localDay(instant) === draft.date && toTimeInput(instant) === time;
  };
  return exists(draft.startTime) && (!draft.endTime || exists(draft.endTime));
}

export function emptyDraft(date: Date): Draft {
  return {
    title: "",
    course: "",
    date: localDay(date),
    startTime: "09:00",
    endTime: "",
    allDay: false,
    location: "",
    note: "",
  };
}

export function draftFrom(task: CalendarTask, note: string | null): Draft {
  const start = new Date(task.start);
  return {
    title: task.title,
    course: task.course ?? "",
    // An all-day event is on its day as written, not on the day its start falls on in this zone.
    date: task.allDay && task.dateKey ? task.dateKey : localDay(start),
    startTime: toTimeInput(start),
    endTime: task.end ? toTimeInput(new Date(task.end)) : "",
    allDay: task.allDay,
    location: task.location ?? "",
    note: note ?? "",
  };
}

/** A note or a rename must not freeze other fields against future syncs. */
export function changesToEvent(before: Draft, after: Draft): EventEdit {
  const edit: EventEdit = {};
  if (before.title !== after.title) edit.title = after.title.trim();
  if (before.note !== after.note) edit.note = after.note.trim();
  if (before.location !== after.location) edit.location = after.location.trim() || null;
  const changedDay = before.allDay !== after.allDay || before.date !== after.date;
  if (changedDay || (!after.allDay && before.startTime !== after.startTime)) {
    edit.start = localInstant(after.date, after.allDay ? "00:00" : after.startTime);
    edit.allDay = after.allDay;
    edit.dateKey = after.allDay ? after.date : null;
  }
  if (changedDay || before.endTime !== after.endTime) {
    edit.end = !after.allDay && after.endTime ? localInstant(after.date, after.endTime) : null;
  }
  return edit;
}
