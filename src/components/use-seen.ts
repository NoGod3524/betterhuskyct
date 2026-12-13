"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { markChangesAsRead } from "@/components/use-changes";
import type { Announcement } from "@/lib/announcements";
import type { ChangeEntry } from "@/lib/changes";
import { announcementSelection, type ReadSelection, SEEN_ANNOUNCEMENTS_KEY, SEEN_CHANGED, SEEN_FILES_KEY } from "@/lib/seen";

function subscribe(onChange: () => void) {
  window.addEventListener(SEEN_CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SEEN_CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The original baseline and any later individual reads. */
export function useSeenAnnouncementsRaw(): string | null {
  return useSyncExternalStore(subscribe, () => read(SEEN_ANNOUNCEMENTS_KEY), () => null);
}

/** The stored file reads as text, or null. */
export function useSeenFilesRaw(): string | null {
  return useSyncExternalStore(subscribe, () => read(SEEN_FILES_KEY), () => null);
}

/** Tells the parts of the page that read the above that they changed. */
export function announceSeenChanged() {
  window.dispatchEvent(new window.Event(SEEN_CHANGED));
}

/** A storage event can refresh Changes while this tab still renders the previous announcement text. */
export function useViewedAnnouncements(
  list: readonly Announcement[] | null, shown: readonly Announcement[], entries: readonly ChangeEntry[],
) {
  const snapshot = useRef<{ list: readonly Announcement[]; entries: readonly ChangeEntry[] } | null>(null);
  const pending = useRef<ReadSelection | null>(null);
  useEffect(() => {
    if (!list) {
      snapshot.current = null;
      pending.current = null;
      return;
    }
    if (snapshot.current?.list !== list) snapshot.current = { list, entries };
    pending.current = announcementSelection(shown, snapshot.current.entries);
  }, [list, shown, entries]);
  useEffect(() => () => {
    const read = pending.current;
    if (read?.announcements?.length) void markChangesAsRead(read);
  }, []);
}

/** Mounted file rows count even if the student closes a folder again before leaving. */
export function useViewedFiles(enabled: boolean) {
  const viewed = useRef(new Map<string, string | undefined>());
  useEffect(() => {
    if (!enabled) viewed.current.clear();
  }, [enabled]);
  useEffect(() => () => {
    const rows = viewed.current;
    if (rows.size) void markChangesAsRead({
      files: [...rows.keys()], ids: [...rows.values()].filter((id): id is string => !!id),
    });
  }, []);
  return useCallback((id: string, changeId?: string) => {
    if (enabled) viewed.current.set(id, changeId);
  }, [enabled]);
}
