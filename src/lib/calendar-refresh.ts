import type { CalendarImportResult } from "./calendar-types.ts";
import { updateSubscription, type Subscription } from "./subscriptions.ts";

type RefreshOutcome =
  | { kind: "updated"; events: number }
  | { kind: "failed"; message: string }
  | { kind: "skipped" };

type RefreshAccess = {
  read(): Subscription[];
  write(subscriptions: Subscription[]): void;
  load(url: string): Promise<CalendarImportResult>;
  failure: string;
};

/** Coalesce a refresh for the same cached feed and ignore work superseded by a write. */
export function createCalendarRefresher() {
  const pending = new Map<string, { before: Subscription; outcome: Promise<RefreshOutcome> }>();

  function sameFeed(before: Subscription, after: Subscription | undefined) {
    return after?.url === before.url && after.events === before.events;
  }

  return function refresh(id: string, { read, write, load, failure }: RefreshAccess): Promise<RefreshOutcome> {
    const before = read().find((entry) => entry.id === id);
    if (!before?.url) return Promise.resolve({ kind: "skipped" });
    const running = pending.get(id);
    if (running && sameFeed(running.before, before)) return running.outcome;

    const url = before.url;
    const outcome = Promise.resolve().then(async (): Promise<RefreshOutcome> => {
      let patch: Partial<Subscription>;
      let result: RefreshOutcome;
      try {
        const calendar = await load(url);
        patch = { events: calendar.events, name: calendar.calendarName, importedAt: calendar.importedAt, lastError: null };
        result = { kind: "updated", events: calendar.events.length };
      } catch (error) {
        const message = error instanceof Error ? error.message : failure;
        patch = { lastError: message };
        result = { kind: "failed", message };
      }

      const latest = read();
      if (pending.get(id)?.outcome !== outcome || !sameFeed(before, latest.find((entry) => entry.id === id))) {
        return { kind: "skipped" };
      }
      write(updateSubscription(latest, id, patch));
      return result;
    }).finally(() => {
      if (pending.get(id)?.outcome === outcome) pending.delete(id);
    });
    pending.set(id, { before, outcome });
    return outcome;
  };
}
