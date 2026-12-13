"use client";

import { useState, type FormEvent } from "react";
import { ChevronRight, Plus, X } from "lucide-react";

import { useCalendar } from "@/components/calendar-provider";
import {
  COURSE_COMPONENTS,
  MAX_COURSES,
  type CourseComponent,
} from "@/lib/courses";
import { t } from "@/lib/i18n";

/** Manual labels are optional. Synced courses need no setup. */
export function ConnectSection() {
  const {
    locale,
    courses,
    addCourse,
    editCourse,
    dropCourse,
    setDefaultCourse,
    tasks,
    isImported,
    courseLabelFor,
    courseIdForTask,
  } = useCalendar();
  const [draftCode, setDraftCode] = useState("");
  const [draftComponent, setDraftComponent] = useState<CourseComponent | "">("");
  const atCourseLimit = courses.length >= MAX_COURSES;
  const missing = isImported
    ? tasks.filter((task) => !courseLabelFor(task) && courseIdForTask(task.id) !== null).length
    : 0;
  if (!isImported && courses.length === 0) return null;

  function handleAddCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addCourse(draftCode, draftComponent || null);
    setDraftCode("");
    setDraftComponent("");
  }

  return (
    <section id="connect" className="mt-6">
      <details className="group rounded-xl border border-[var(--line)] px-4 py-3 text-sm sm:px-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-[var(--ink)] [&::-webkit-details-marker]:hidden">
          <ChevronRight size={15} className="shrink-0 text-[var(--blue)] transition group-open:rotate-90" />
          {t(locale, "course.summary")}
          {missing > 0 && (
            <span className="text-xs font-normal text-[var(--muted)]">
              {t(locale, "course.missing", { count: missing })}
            </span>
          )}
        </summary>
        <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
          {t(locale, "course.hint")}
        </p>

        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={handleAddCourse}
        >
          <label className="sr-only" htmlFor="course-code">
            {t(locale, "course.codeLabel")}
          </label>
          <input
            id="course-code"
            type="text"
            value={draftCode}
            onChange={(event) => setDraftCode(event.target.value)}
            placeholder={t(locale, "course.codePlaceholder")}
            autoComplete="off"
            className="h-9 w-44 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm outline-none transition focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue)]/10"
          />
          <select
            aria-label={t(locale, "course.component")}
            value={draftComponent}
            onChange={(event) =>
              setDraftComponent(event.target.value as CourseComponent | "")
            }
            className="h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm outline-none transition focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue)]/10"
          >
            <option value="">{t(locale, "course.componentNone")}</option>
            {COURSE_COMPONENTS.map((component) => (
              <option key={component} value={component}>
                {component}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!draftCode.trim() || atCourseLimit}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--accent-ink)] transition hover:border-[var(--line-strong)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={15} />
            {t(locale, "course.add")}
          </button>
          {atCourseLimit && (
            <span className="text-xs text-[var(--muted)]">
              {t(locale, "course.limit", { max: MAX_COURSES })}
            </span>
          )}
        </form>

        {courses.length > 0 && (
          <ul className="mt-3 space-y-2">
            {courses.map((course) => (
              <li
                key={course.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
              >
                <input
                  type="text"
                  value={course.code}
                  onChange={(event) =>
                    editCourse(course.id, { code: event.target.value })
                  }
                  aria-label={t(locale, "course.codeLabel")}
                  placeholder={t(locale, "course.codePlaceholder")}
                  autoComplete="off"
                  className="h-8 w-40 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-sm outline-none transition focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue)]/10"
                />
                <select
                  aria-label={t(locale, "course.component")}
                  value={course.component ?? ""}
                  onChange={(event) =>
                    editCourse(course.id, {
                      component: (event.target.value || null) as CourseComponent | null,
                    })
                  }
                  className="h-8 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-sm outline-none transition focus:border-[var(--blue)] focus:ring-4 focus:ring-[var(--blue)]/10"
                >
                  <option value="">{t(locale, "course.componentNone")}</option>
                  {COURSE_COMPONENTS.map((component) => (
                    <option key={component} value={component}>
                      {component}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-pressed={course.isDefault}
                  onClick={() =>
                    setDefaultCourse(course.isDefault ? null : course.id)
                  }
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    course.isDefault
                      ? "border-[var(--navy)] bg-[var(--navy)] text-white"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--accent-ink)]"
                  }`}
                >
                  {t(
                    locale,
                    course.isDefault ? "course.isDefault" : "course.makeDefault",
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => dropCourse(course.id)}
                  aria-label={t(locale, "course.removeLabel", {
                    code: course.code.trim() || t(locale, "course.untitled"),
                  })}
                  className="ml-auto grid size-7 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </details>
    </section>
  );
}
