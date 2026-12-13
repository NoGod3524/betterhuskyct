"use client";

import { useEffect, useState } from "react";

import {
  buildCustomEvent,
  CUSTOM_EVENTS_STORAGE_KEY,
  MAX_CUSTOM_EVENTS,
  editCustomEvent as applyCustomEventEdit,
  isCustomEventId,
  removeCustomEvent as dropCustomEvent,
  restoreCustomEvents,
  saveCustomEvents,
  type CustomEvent as CustomCalendarEvent,
  type CustomEventInput,
} from "@/lib/custom-events";
import {
  deleteEvent as deleteOverlayEvent,
  EMPTY_OVERLAY,
  EVENT_OVERLAY_STORAGE_KEY,
  noteFor as overlayNoteFor,
  resetImportedEvents,
  restoreEvent as restoreOverlayEvent,
  restoreEventOverlay,
  saveEventOverlay,
  setEventEdit,
  unhideEvent as showOverlayEvent,
  type EventEdit,
  type EventOverlay,
} from "@/lib/event-overlay";
import { t, type Locale } from "@/lib/i18n";
import { dismissNotice, restoreMoveLog, saveMoveLog, type MoveLog } from "@/lib/moved-deadlines";
import { writeStorageBatch, type StorageWriter } from "@/lib/storage-batch";

/**
 * What the student changed on the calendar by hand: corrections to imported events, events of
 * their own, and the notices about deadlines the teacher moved. See `event-overlay.ts` and
 * `custom-events.ts` for why a correction and an own event are kept apart.
 */
export function useEventEdits(
  locale: Locale,
  save: (write: () => void) => boolean,
  setError: (message: string | null) => void,
) {
  const [eventOverlay, setEventOverlay] = useState<EventOverlay>(EMPTY_OVERLAY);
  const [customEvents, setCustomEvents] = useState<CustomCalendarEvent[]>([]);
  const [moveLog, setMoveLog] = useState<MoveLog>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setEventOverlay(restoreEventOverlay(window.localStorage));
        setMoveLog(restoreMoveLog(window.localStorage));
        setCustomEvents(restoreCustomEvents(window.localStorage));
      } catch {
        // Blocked storage: nothing edited, and the provider says storage failed.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    function readEdits(event: StorageEvent) {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key === null || event.key === EVENT_OVERLAY_STORAGE_KEY) setEventOverlay(restoreEventOverlay(window.localStorage));
      if (event.key === null || event.key === CUSTOM_EVENTS_STORAGE_KEY) setCustomEvents(restoreCustomEvents(window.localStorage));
    }
    window.addEventListener("storage", readEdits);
    return () => window.removeEventListener("storage", readEdits);
  }, []);

  function commitOverlay(next: EventOverlay, saveRelated?: (staged: StorageWriter) => void) {
    if (!save(() => writeStorageBatch(window.localStorage, (staged) => {
      saveEventOverlay(staged, next);
      saveRelated?.(staged);
    }))) {
      throw new Error(t(locale, "errors.saveFailed"));
    }
    setEventOverlay(next);
  }

  function commitCustomEvents(next: CustomCalendarEvent[], saveRelated?: (staged: StorageWriter) => void) {
    if (next.length > MAX_CUSTOM_EVENTS) {
      const message = t(locale, "events.full", { max: MAX_CUSTOM_EVENTS });
      setError(message);
      throw new Error(message);
    }
    if (!save(() => writeStorageBatch(window.localStorage, (staged) => {
      saveCustomEvents(staged, next);
      saveRelated?.(staged);
    }))) throw new Error(t(locale, "errors.saveFailed"));
    setCustomEvents(next);
  }

  /**
   * One form for both kinds of event: an own one is edited in place, since the student owns the
   * whole record; a correction to an imported one goes into the overlay instead, so the next
   * collection still finds it. `taskId` decides which by its own namespace.
   */
  function editEvent(taskId: string, edit: EventEdit, saveRelated?: (staged: StorageWriter) => void) {
    if (isCustomEventId(taskId)) commitCustomEvents(applyCustomEventEdit(restoreCustomEvents(window.localStorage), taskId, edit), saveRelated);
    else commitOverlay(setEventEdit(restoreEventOverlay(window.localStorage), taskId, edit), saveRelated);
  }

  function hideEvent(taskId: string) {
    commitOverlay(deleteOverlayEvent(restoreEventOverlay(window.localStorage), taskId));
  }

  function unhideEvent(taskId: string) {
    commitOverlay(showOverlayEvent(restoreEventOverlay(window.localStorage), taskId));
  }

  function deleteEvent(taskId: string) {
    if (isCustomEventId(taskId)) commitCustomEvents(dropCustomEvent(restoreCustomEvents(window.localStorage), taskId));
    else hideEvent(taskId);
  }

  /** Back to exactly what HuskyCT sent. Meaningless for an own event: there is no original. */
  function restoreEvent(taskId: string) {
    if (!isCustomEventId(taskId)) commitOverlay(restoreOverlayEvent(restoreEventOverlay(window.localStorage), taskId));
  }

  function addCustomEvents(inputs: CustomEventInput[], saveRelated?: (staged: StorageWriter) => void) {
    if (inputs.length === 0 && !saveRelated) return;
    const events = new Map(restoreCustomEvents(window.localStorage).map((event) => [event.id, event]));
    for (const input of inputs) {
      const event = buildCustomEvent(input);
      if (!events.has(event.id)) events.set(event.id, event);
    }
    commitCustomEvents([...events.values()], saveRelated);
  }

  function addCustomEvent(input: CustomEventInput, saveRelated?: (staged: StorageWriter, id: string) => void): string {
    const event = buildCustomEvent(input);
    addCustomEvents([{ ...input, id: event.id }], (staged) => saveRelated?.(staged, event.id));
    return event.id;
  }

  function dismissMoveNotice(taskId: string) {
    const next = dismissNotice(restoreMoveLog(window.localStorage), taskId);
    if (save(() => saveMoveLog(window.localStorage, next))) setMoveLog(next);
  }

  return {
    eventOverlay,
    setEventOverlay,
    customEvents,
    moveLog,
    setMoveLog,
    editEvent,
    hideEvent,
    unhideEvent,
    deleteEvent,
    restoreEvent,
    restoreAllEvents: () => commitOverlay(resetImportedEvents(restoreEventOverlay(window.localStorage))),
    eventNoteFor: (taskId: string): string | null =>
      isCustomEventId(taskId) ? (customEvents.find((event) => event.id === taskId)?.note ?? null) : overlayNoteFor(eventOverlay, taskId),
    isEventEdited: (taskId: string) => Boolean(eventOverlay.edits[taskId]) || eventOverlay.deletedIds.includes(taskId),
    hasEventEdits: Object.keys(eventOverlay.edits).length > 0 || eventOverlay.deletedIds.some((id) => !isCustomEventId(id)),
    addCustomEvent,
    addCustomEvents,
    dismissMoveNotice,
  };
}
