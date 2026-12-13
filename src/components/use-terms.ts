"use client";

import { useMemo, useSyncExternalStore } from "react";
import { withChangesLock } from "@/lib/changes";
import { writeStorageBatch } from "@/lib/storage-batch";
import { isTerm, parseTerms, TERMS_KEY } from "@/lib/terms";

export const TERMS_CHANGED = "huskypilot:terms-changed";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener(TERMS_CHANGED, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(TERMS_CHANGED, refresh);
  };
}

function snapshot() {
  try { return window.localStorage.getItem(TERMS_KEY); }
  catch { return null; }
}

export function useTerms() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  return useMemo(() => parseTerms(raw), [raw]);
}

/** Share the sync lock so an arriving course list cannot overwrite a choice made in another tab. */
export async function setArchived(term: string, archived: boolean): Promise<boolean> {
  if (!isTerm(term)) return false;
  try {
    return await withChangesLock(() => {
      const storage = window.localStorage;
      const current = parseTerms(storage.getItem(TERMS_KEY));
      if (!Object.values(current.courses).includes(term)) return false;
      const next = { ...current, archived: { ...current.archived, [term]: archived } };
      writeStorageBatch(storage, (staged) => staged.setItem(TERMS_KEY, JSON.stringify(next)));
      window.dispatchEvent(new window.Event(TERMS_CHANGED));
      return true;
    });
  } catch { return false; }
}
