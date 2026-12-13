"use client";

import { useEffect, useRef, useState } from "react";
import { BACKGROUND_PROTOCOL } from "@/lib/background-sync";
import type { CalendarTask } from "@/lib/calendar-types";
import { reminderView } from "@/lib/reminders";
import type { TermStore } from "@/lib/terms";

/** Only the extension schedules and delivers notifications. Send saved decisions after
 * hydration so the worker can still respect them when every app tab is closed. */
export function useReminders(
  ready: boolean, originals: CalendarTask[], saved: { tasks: CalendarTask[]; hiddenTasks: CalendarTask[] },
  done: Set<string>, reopened: Set<string>, terms: TermStore,
) {
  const last = useRef<string | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    // Older extensions, standalone userscripts and pages without a relay need no projection.
    const receive = (event: MessageEvent) => {
      const message = event.data;
      if (event.source === window && event.origin === window.location.origin &&
        message?.protocol === BACKGROUND_PROTOCOL && message.target === "app" && message.kind === "request-reminders") {
        setConnected(true);
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    if (!ready || !connected) return;
    const view = reminderView(originals, saved.tasks, saved.hiddenTasks, done, reopened, terms);
    const signature = JSON.stringify(view);
    if (signature === last.current) return;
    last.current = signature;
    window.postMessage({ protocol: BACKGROUND_PROTOCOL, target: "relay", kind: "reminder-state", view }, window.location.origin);
  }, [ready, connected, originals, saved, done, reopened, terms]);
}
