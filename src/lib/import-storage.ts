import { parseCalendarImportResult, type CalendarImportResult } from "./calendar-types.ts";
import { isRecord } from "./payload.ts";

export const IMPORT_STORAGE_KEY = "huskypilot.importedCalendar.v1";
const IMPORT_STORAGE_VERSION = 1;
type StoredImportPayload = CalendarImportResult & { version: number };

export function parseStoredImportPayload(rawValue: string): StoredImportPayload | null {
  try {
    const parsed: unknown = JSON.parse(rawValue);
    if (!isRecord(parsed) || parsed.version !== IMPORT_STORAGE_VERSION) return null;
    const calendar = parseCalendarImportResult(parsed);
    return calendar ? { version: IMPORT_STORAGE_VERSION, ...calendar } : null;
  } catch {
    return null;
  }
}

export function serializeImportPayload(result: CalendarImportResult): string {
  const payload: StoredImportPayload = {
    version: IMPORT_STORAGE_VERSION,
    calendarName: result.calendarName,
    importedAt: result.importedAt,
    events: result.events,
  };

  return JSON.stringify(payload);
}

export function restoreImportedCalendar(storage: Storage): {
  calendar: CalendarImportResult | null;
  recoveredFromCorruptData: boolean;
} {
  const raw = storage.getItem(IMPORT_STORAGE_KEY);
  if (!raw) {
    return { calendar: null, recoveredFromCorruptData: false };
  }

  const parsed = parseStoredImportPayload(raw);
  if (!parsed) {
    storage.removeItem(IMPORT_STORAGE_KEY);
    return { calendar: null, recoveredFromCorruptData: true };
  }

  return {
    calendar: {
      calendarName: parsed.calendarName,
      importedAt: parsed.importedAt,
      events: parsed.events,
    },
    recoveredFromCorruptData: false,
  };
}

export function saveImportedCalendar(
  storage: Storage,
  result: CalendarImportResult,
) {
  storage.setItem(IMPORT_STORAGE_KEY, serializeImportPayload(result));
}

export function clearImportedCalendar(storage: Storage) {
  storage.removeItem(IMPORT_STORAGE_KEY);
}
