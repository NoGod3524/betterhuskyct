"use client";

import { useMemo, useSyncExternalStore } from "react";

import { DECISIONS_CHANGED, DECISIONS_KEY, parseDecisions, type Decisions } from "@/lib/announcement-decisions";
import { parseVersions, VERSIONS_CHANGED, VERSIONS_KEY, type VersionStore } from "@/lib/announcement-versions";
import { writeStorageBatch, type StorageWriter } from "@/lib/storage-batch";

function subscribe(onChange: () => void) {
  window.addEventListener(VERSIONS_CHANGED, onChange);
  window.addEventListener(DECISIONS_CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(VERSIONS_CHANGED, onChange);
    window.removeEventListener(DECISIONS_CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** What each announcement said each time it was saved. Empty on the server. */
export function useVersionStore(): VersionStore {
  const raw = useSyncExternalStore(subscribe, () => read(VERSIONS_KEY), () => null);
  return useMemo(() => parseVersions(raw), [raw]);
}

/** What the student has decided about the candidates. */
export function useDecisions(): Decisions {
  const raw = useSyncExternalStore(subscribe, () => read(DECISIONS_KEY), () => null);
  return useMemo(() => parseDecisions(raw), [raw]);
}

export function stageDecisions(staged: StorageWriter, change: (current: Decisions) => Decisions) {
  const current = parseDecisions(window.localStorage.getItem(DECISIONS_KEY));
  const next = change(current);
  if (next !== current) staged.setItem(DECISIONS_KEY, JSON.stringify(next));
}

export function announceDecisions() {
  window.dispatchEvent(new window.Event(DECISIONS_CHANGED));
}

/** Re-read the saved decisions at the click and notify subscribers only after success. */
export function updateDecisions(change: (current: Decisions) => Decisions): boolean {
  try {
    writeStorageBatch(window.localStorage, (staged) => stageDecisions(staged, change));
    announceDecisions();
    return true;
  } catch {
    return false;
  }
}

