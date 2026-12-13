"use client";

import { useEffect, useRef, useState } from "react";
import { Ellipsis, EyeOff, Pencil, StickyNote } from "lucide-react";

import { useCalendar } from "@/components/calendar-provider";
import { EventForm } from "@/components/calendar-event-form";
import type { CalendarTask } from "@/lib/calendar-types";
import { t } from "@/lib/i18n";

export function TaskActions({ task, hasNote, missingCourse }: { task: CalendarTask; hasNote: boolean; missingCourse: boolean }) {
  const { locale, hideEvent } = useCalendar();
  const [placement, setPlacement] = useState<"above" | "below" | null>(null);
  const open = placement !== null;
  const [editor, setEditor] = useState<"edit" | "note" | null>(null);
  const [failed, setFailed] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = t(locale, "task.actions", { title: task.title });

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!container.current?.contains(event.target as Node)) setPlacement(null);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function close() {
    setPlacement(null);
    trigger.current?.focus();
  }

  function edit(mode: "edit" | "note") {
    close();
    setEditor(mode);
  }

  const action = "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-[var(--subtle)] focus-visible:bg-[var(--subtle)]";
  return (
    <div
      ref={container}
      className="relative -mr-1.5 -mt-1 flex shrink-0 items-center gap-1"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") close();
      }}
    >
      {missingCourse && (
        <button type="button" className="tap-link text-xs font-medium text-[var(--link)] hover:underline" onClick={() => edit("edit")}>
          {t(locale, "course.set")}
        </button>
      )}
      <button
        ref={trigger}
        type="button"
        className="tap-icon grid size-7 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--subtle)] hover:text-[var(--ink)] aria-expanded:bg-[var(--subtle)]"
        aria-label={label}
        aria-expanded={open}
        onClick={(event) => {
          if (open) return close();
          setFailed(false);
          // Leave space for the three touch targets and the phone's navigation bar.
          const { top, bottom } = event.currentTarget.getBoundingClientRect();
          const below = window.innerHeight - bottom;
          setPlacement(below < 224 && top > below ? "above" : "below");
        }}
      >
        <Ellipsis size={17} aria-hidden />
      </button>
      {open && (
        <div
          role="group"
          aria-label={label}
          className={`absolute right-0 z-30 max-h-[50dvh] w-44 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 text-[var(--ink)] shadow-lg ${placement === "above" ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          <button type="button" className={action} onClick={() => edit("edit")}>
            <Pencil size={14} aria-hidden />{t(locale, "task.edit")}
          </button>
          <button type="button" className={action} onClick={() => edit("note")}>
            <StickyNote size={14} aria-hidden />{t(locale, hasNote ? "task.editNote" : "task.addNote")}
          </button>
          <button type="button" className={action} onClick={() => {
            try { hideEvent(task.id); }
            catch { setFailed(true); }
          }}>
            <EyeOff size={14} aria-hidden />{t(locale, "task.hide")}
          </button>
          {failed && <p role="alert" className="px-2 py-1 text-xs text-[var(--danger)]">{t(locale, "errors.saveFailed")}</p>}
        </div>
      )}
      {editor && <EventForm target={{ mode: "edit", task, card: editor }} onClose={() => setEditor(null)} />}
    </div>
  );
}

/** Only offer expansion if the rendered text actually exceeds two lines. */
export function TaskNote({ note }: { note: string }) {
  const { locale } = useCalendar();
  const text = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const element = text.current;
    if (!element || expanded) return;
    const measure = () => setClipped(element.scrollHeight > element.clientHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [note, expanded]);
  return (
    <div className="mt-2 border-l-2 border-[var(--line-strong)] pl-2 text-xs leading-5 text-[var(--muted)]">
      <p ref={text} className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${expanded ? "" : "line-clamp-2"}`}>{note}</p>
      {(clipped || expanded) && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="tap-link font-medium text-[var(--link)] hover:underline">
          {t(locale, expanded ? "task.collapseNote" : "task.expandNote")}
        </button>
      )}
    </div>
  );
}
