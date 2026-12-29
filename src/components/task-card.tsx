"use client";

import { useId } from "react";
import { CalendarClock, Clock3, MapPin, X } from "lucide-react";

import { useCalendar } from "@/components/calendar-provider";
import { CourseOutlineLink } from "@/components/course-outline-link";
import { TaskActions, TaskNote } from "@/components/task-actions";
import type { CalendarTask, TaskGroup } from "@/lib/calendar-types";
import { chipStyle } from "@/lib/course-colors";
import type { CourseOutlineLookup } from "@/lib/course-outline";
import { isCustomEventId } from "@/lib/custom-events";
import { formatTaskTime, isDueSoon } from "@/lib/calendar-view";
import { t, type Locale } from "@/lib/i18n";
import { useInBrowser } from "@/lib/use-in-browser";
import type { DoneLabel } from "@/lib/task-status";

const courseStyles = [
  "bg-[var(--c-dbe8ff)] text-[var(--c-1851a5)]",
  "bg-[var(--c-e0f0e8)] text-[var(--c-23724b)]",
  "bg-[var(--c-f2e4fa)] text-[var(--c-7c3e9d)]",
  "bg-[var(--c-fff0d9)] text-[var(--c-9b5a05)]",
  "bg-[var(--c-ffe4e1)] text-[var(--c-a34235)]",
];

function styleForCourse(course: string) {
  const hash = Array.from(course).reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  return courseStyles[hash % courseStyles.length];
}

/** "10/17 11:59 PM", or "10/17 23:59" in Chinese: short, since it sits beside a time already. */
function movedTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" })
    .format(new Date(iso))
    .replace(",", "");
}

export function TaskCard({
  task,
  agenda = false,
  outlineFor,
  group,
  now,
  completed,
  doneLabel = null,
  timeLabel,
  overdue = false,
  onToggleComplete,
  locale,
}: {
  task: CalendarTask;
  /** Today groups rows on one surface. The full to-do list keeps individual course cards. */
  agenda?: boolean;
  outlineFor: CourseOutlineLookup;
  group: TaskGroup["key"];
  now: Date;
  completed: boolean;
  /** Why it is done, when HuskyCT says so: the card names it. */
  doneLabel?: DoneLabel | null;
  /** Overrides the time line, for a list that spans more than a week. */
  timeLabel?: string;
  overdue?: boolean;
  onToggleComplete: (taskId: string) => void;
  locale: Locale;
}) {
  const { courseIdForTask, courseLabelFor, courseColorFor, moveNotices, dismissMoveNotice, eventNoteFor, isImported } = useCalendar();
  const moved = moveNotices[task.id];
  const inBrowser = useInBrowser();
  const course = courseLabelFor(task);
  const checkboxId = useId();
  const editable = inBrowser && (isImported || isCustomEventId(task.id));
  const note = editable ? eventNoteFor(task.id) : null;
  const color = course ? courseColorFor(course.code) : null;
  const courseStyle = color && agenda ? {
    backgroundColor: `color-mix(in srgb, ${color} 14%, var(--surface))`,
    color: `color-mix(in srgb, ${color} 35%, var(--ink))`,
  } : color ? chipStyle(color) : undefined;

  return (
    <article
      className={agenda ? "today-task group" : `card group p-3.5 transition hover:border-[var(--line-strong)] ${completed ? "bg-[var(--canvas)] shadow-none" : ""}`}
      style={!agenda && color && !completed ? { borderLeftColor: color, borderLeftWidth: 3 } : undefined}
    >
      <div className="flex items-start gap-3">
        <label htmlFor={checkboxId} className="tap-check shrink-0">
          <input
            id={checkboxId}
            type="checkbox"
            checked={completed}
            onChange={() => onToggleComplete(task.id)}
            aria-label={t(locale, completed ? "task.markIncomplete" : "task.markComplete", {
              title: task.title,
            })}
            className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--blue)]"
          />
        </label>
        <div className={agenda ? "today-task-body min-w-0 flex-1" : "min-w-0 flex-1"}>
          <div className={agenda ? "today-task-heading" : "flex items-start gap-1.5"}>
            <h4
              className={`min-w-0 flex-1 break-words text-sm font-medium leading-5 ${completed ? "text-[var(--muted)] line-through" : "text-[var(--ink)]"}`}
            >
              <label htmlFor={checkboxId} className="cursor-pointer">{task.title}</label>
            </h4>
            {doneLabel === "submitted" || doneLabel === "graded" ? (
              <span
                className="shrink-0 rounded-md bg-[var(--success-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--success)]"
                title={t(locale, "task.doneByHuskyctHint")}
              >
                {t(locale, doneLabel === "graded" ? "badge.graded" : "badge.submitted")}
              </span>
            ) : overdue && !completed ? (
              <span className="shrink-0 rounded-md bg-[var(--danger-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--danger)]">
                {t(locale, "badge.overdue")}
              </span>
            ) : !completed && isDueSoon(task, now) ? (
              <span className="shrink-0 rounded-md bg-[var(--danger-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--danger)]">
                {t(locale, "badge.dueSoon")}
              </span>
            ) : null}
            {editable && (
              <TaskActions task={task} hasNote={Boolean(note)} missingCourse={!course && courseIdForTask(task.id) !== null} />
            )}
          </div>
          <div className={agenda ? "today-task-meta" : "mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-[var(--muted)]"}>
            {course && (
              <span
                className={`max-w-full truncate rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                  color ? "" : styleForCourse(course.code)
                }`}
                style={courseStyle}
                title={course.code}
                data-course-color={color ?? undefined}
              >
                {course.code}
                {course.component ? ` · ${course.component}` : ""}
              </span>
            )}
            {task.kind && <span>{t(locale, task.kind === "class" ? "kind.class" : "kind.assignment")}</span>}
            <span className="flex items-center gap-1 tabular-nums">
              <Clock3 size={12} />
              {inBrowser ? (timeLabel ?? formatTaskTime(task, group, locale)) : null}
            </span>
            <CourseOutlineLink href={outlineFor(course?.code, task.sourceCourseId)} locale={locale} />
            {task.location && (
              <span className="flex max-w-full items-center gap-1 truncate" title={task.location}>
                <MapPin size={12} className="shrink-0" />
                <span className="truncate">{task.location}</span>
              </span>
            )}
          </div>
          {note && <TaskNote note={note} />}
          {moved && inBrowser ? (
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-[var(--warning)]" role="status">
              <CalendarClock size={13} className="mt-[3px] shrink-0" />
              <span className="min-w-0 flex-1">
                {t(locale, "task.moved", { from: movedTime(moved.from, locale), to: movedTime(moved.to, locale) })}
              </span>
              <button
                type="button"
                onClick={() => dismissMoveNotice(task.id)}
                aria-label={t(locale, "task.movedDismiss")}
                title={t(locale, "task.movedDismiss")}
                className="-mr-1 mt-px shrink-0 rounded p-1 hover:bg-[var(--canvas)]"
              >
                <X size={12} />
              </button>
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
