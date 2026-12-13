"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useCalendar } from "@/components/calendar-provider";

import { CHANGES_CHANGED, CHANGES_KEY, parseChanges, withChangesLock } from "@/lib/changes";
import { saveReadSelection, SEEN_CHANGED, type ReadSelection } from "@/lib/seen";

const UNAVAILABLE = Symbol("unavailable");

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGES_CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGES_CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(): string | null | typeof UNAVAILABLE {
  try {
    return window.localStorage.getItem(CHANGES_KEY);
  } catch {
    return UNAVAILABLE;
  }
}

/** The server and first browser render agree; saved entries arrive after hydration. */
export function useChanges() {
  const { now, scope } = useCalendar();
  const raw = useSyncExternalStore(subscribe, read, () => undefined);
  const store = useMemo(() => {
    const all = parseChanges(typeof raw === "string" ? raw : null, now);
    return { ...all, entries: all.entries.filter(scope.includesChange) };
  }, [raw, now, scope]);
  return { store, ready: raw !== undefined, unavailable: raw === UNAVAILABLE };
}

export async function markChangesAsRead(selection: ReadSelection): Promise<boolean> {
  try {
    return await withChangesLock(() => {
      saveReadSelection(window.localStorage, selection);
      window.dispatchEvent(new window.Event(CHANGES_CHANGED));
      window.dispatchEvent(new window.Event(SEEN_CHANGED));
      return true;
    });
  } catch {
    return false;
  }
}
