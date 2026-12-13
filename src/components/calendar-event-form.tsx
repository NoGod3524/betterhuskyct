"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Trash2, X } from "lucide-react";

import { useCalendar } from "@/components/calendar-provider";
import { CoursePicker } from "@/components/course-picker";
import type { CourseChoice } from "@/lib/courses";
import type { CalendarTask } from "@/lib/calendar-types";
import { isCustomEventId } from "@/lib/custom-events";
import { changesToEvent, draftFrom, emptyDraft, localInstant, validDraftTime } from "@/lib/event-draft";
import { t } from "@/lib/i18n";

function fieldClass() {
  return "h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm outline-none transition focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue)]/10";
}

/** What the form is for: a new event on a day, or a change to one already on the calendar. */
export type EventFormTarget = { mode: "add"; date: Date } | { mode: "edit"; task: CalendarTask; card?: "edit" | "note" };

/**
 * Shared by the calendar and task cards. An event the student added is edited in place; a
 * correction to an imported one goes into the overlay, so the next collection still finds it.
 */
export function EventForm({ target, onClose }: { target: EventFormTarget; onClose: () => void }) {
  const { locale, courseIdForTask, editTaskCourse, editEvent, addCustomEvent, restoreEvent, deleteEvent, isEventEdited, eventNoteFor } = useCalendar();
  const [original] = useState(() =>
    target.mode === "add" ? emptyDraft(target.date) : draftFrom(target.task, eventNoteFor(target.task.id)),
  );
  const [draft, setDraft] = useState(original);
  const [formError, setFormError] = useState<string | null>(null);
  const card = target.mode === "edit" ? target.card : undefined;
  const [initialCourse] = useState(() => target.mode === "edit" ? courseIdForTask(target.task.id) : undefined);
  const [choice, setChoice] = useState<CourseChoice>(initialCourse);
  const noteOnly = card === "note";
  const heading = noteOnly ? t(locale, original.note ? "task.editNote" : "task.addNote")
    : card ? t(locale, "task.edit") : t(locale, target.mode === "add" ? "calendar.newEvent" : "calendar.editEvent");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector<HTMLElement>(noteOnly ? "textarea" : "input")?.focus();
    return () => element.close();
  }, [noteOnly]);

  function saveDraftChange(change: () => void) {
    try { change(); onClose(); }
    catch (error) { setFormError(error instanceof Error ? error.message : t(locale, "errors.saveFailed")); }
  }

  function saveDraft() {
    if (!noteOnly && !draft.title.trim()) {
      setFormError(t(locale, "calendar.emptyTitleError"));
      return;
    }
    if (!noteOnly && !validDraftTime(draft)) {
      setFormError(t(locale, "calendar.invalidTime"));
      return;
    }
    if (target.mode === "edit") {
      const changes = changesToEvent(original, draft);
      if (card === "edit" && choice !== initialCourse) {
        if (choice && typeof choice === "object" && !choice.code.trim()) {
          setFormError(t(locale, "course.required"));
          return;
        }
        saveDraftChange(() => editTaskCourse(target.task.id, choice, changes));
      } else if (Object.keys(changes).length === 0) onClose();
      else saveDraftChange(() => editEvent(target.task.id, changes));
      return;
    }
    const start = localInstant(draft.date, draft.allDay ? "00:00" : draft.startTime);
    const end = !draft.allDay && draft.endTime ? localInstant(draft.date, draft.endTime) : null;
    const fields = {
      title: draft.title.trim(),
      course: draft.course.trim() || null,
      start,
      end,
      allDay: draft.allDay,
      location: draft.location.trim() || null,
      note: draft.note.trim() || null,
    };

    saveDraftChange(() => { addCustomEvent(fields); });
  }

  const editingTaskId = target.mode === "edit" ? target.task.id : null;
  const editingIsCustom = editingTaskId ? isCustomEventId(editingTaskId) : false;
  const editingIsEdited = editingTaskId ? isEventEdited(editingTaskId) : false;

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      className="scrim fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-end justify-center border-0 p-0 text-[var(--ink)] backdrop-blur-[2px] backdrop:bg-transparent open:flex sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="rise-in max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold">
            {heading}
          </h3>
          <button
            type="button"
            aria-label={t(locale, "calendar.cancel")}
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--subtle)]"
          >
            <X size={16} />
          </button>
        </div>

        {noteOnly ? <p className="mt-1 break-words text-sm text-[var(--muted)]">{original.title}</p> : null}
        {!card && editingIsEdited && !editingIsCustom && (
          <p className="mt-2 rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--warning)]">
            {t(locale, "calendar.editedBadge")}
          </p>
        )}

        <div className="mt-4 grid gap-3">
          {!noteOnly && <>
            <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
              {t(locale, "calendar.fieldTitle")}
              <input
                className={fieldClass()}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </label>

            {card === "edit" && <CoursePicker value={choice} onChange={setChoice} className={fieldClass()} />}
            {!card && <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
              {t(locale, "calendar.fieldCourse")}
              <input
                className={fieldClass()}
                value={draft.course}
                onChange={(event) => setDraft({ ...draft, course: event.target.value })}
              />
            </label>}

            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
                {t(locale, "calendar.fieldDate")}
                <input
                  type="date"
                  className={fieldClass()}
                  value={draft.date}
                  onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                />
              </label>
              <label className="flex items-end gap-2 pb-2 text-xs font-medium text-[var(--muted)]">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--blue)]"
                  checked={draft.allDay}
                  onChange={(event) => setDraft({ ...draft, allDay: event.target.checked })}
                />
                {t(locale, "calendar.fieldAllDay")}
              </label>
            </div>

            {!draft.allDay && (
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
                  {t(locale, card ? "task.dueTime" : "calendar.fieldStartTime")}
                  <input
                    type="time"
                    className={fieldClass()}
                    value={draft.startTime}
                    onChange={(event) => setDraft({ ...draft, startTime: event.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
                  {t(locale, "calendar.fieldEndTime")}
                  <input
                    type="time"
                    className={fieldClass()}
                    value={draft.endTime}
                    onChange={(event) => setDraft({ ...draft, endTime: event.target.value })}
                  />
                </label>
              </div>
            )}

            <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
              {t(locale, "calendar.fieldLocation")}
              <input
                className={fieldClass()}
                value={draft.location}
                onChange={(event) => setDraft({ ...draft, location: event.target.value })}
              />
            </label>
          </>}

          <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
            {t(locale, "calendar.fieldNote")}
            <textarea
              className="min-h-[70px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none transition focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue)]/10"
              value={draft.note}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
            />
          </label>

          {formError && <p role="alert" className="text-xs text-[var(--danger)]">{formError}</p>}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={saveDraft}
            className="btn btn-primary h-9 px-4"
          >
            {t(locale, "calendar.save")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-quiet h-9 px-4"
          >
            {t(locale, "calendar.cancel")}
          </button>

          {editingTaskId && !card && (
            <div className="ml-auto flex items-center gap-2">
              {editingIsEdited && !editingIsCustom && (
                <button
                  type="button"
                  onClick={() => {
                    saveDraftChange(() => restoreEvent(editingTaskId));
                  }}
                  className="btn btn-quiet h-9 text-xs"
                >
                  <RotateCcw size={13} />
                  {t(locale, "calendar.restoreOriginal")}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  saveDraftChange(() => deleteEvent(editingTaskId));
                }}
                className="btn btn-quiet h-9 text-xs text-[var(--danger)] hover:!bg-[var(--danger-soft)]"
              >
                <Trash2 size={13} />
                {t(locale, "calendar.delete")}
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
