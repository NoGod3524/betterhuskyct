"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Check, ListChecks, RefreshCw } from "lucide-react";

import { AiPlanBanner } from "@/components/ai-plan-panel";
import { useCalendar } from "@/components/calendar-provider";
import { ChangesSection } from "@/components/changes-section";
import { ListSkeleton } from "@/components/list-skeleton";
import { openSyncCenter } from "@/components/sync-center";
import { TaskCard } from "@/components/task-card";
import { dueLabel } from "@/components/todo-section";
import { useCourseSources } from "@/components/use-course-list";
import { t, type TranslationKey } from "@/lib/i18n";
import { usePhone } from "@/lib/use-in-browser";
import { buildTodo, type TodoSectionKey } from "@/lib/todo";

/** What is due soon enough to belong on the first page; the rest is on To-do. */
const DUE: ReadonlyArray<{ key: TodoSectionKey; title: TranslationKey }> = [
  { key: "overdue", title: "todo.overdue" },
  { key: "today", title: "group.today" },
  { key: "tomorrow", title: "group.tomorrow" },
  { key: "week", title: "todo.week" },
];

/** Before the first sync there is nothing of the student's to show: say how to get it. */
function FirstRun() {
  const { locale } = useCalendar();
  const phone = usePhone();
  return (
    <div className="today-intro">
      <div>
        <p className="font-display text-base font-semibold">{t(locale, phone ? "phone.calendar" : "today.firstTitle")}</p>
        {phone ? <p className="mt-2 text-sm leading-5 text-[var(--muted)]">{t(locale, "phone.start")}</p> : <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--muted)]">
          <li>{t(locale, "today.firstStep1")}</li>
          <li>{t(locale, "today.firstStep2")}</li>
          <li>{t(locale, "today.firstStep3")}</li>
        </ol>}
        <p className="mt-2 text-xs text-[var(--muted)]">{t(locale, "today.demoNote")}</p>
      </div>
      <button type="button" onClick={openSyncCenter} className="btn btn-primary">
        <RefreshCw size={15} aria-hidden />
        {t(locale, phone ? "phone.options" : "today.firstCta")}
      </button>
    </div>
  );
}

/**
 * The first page shows changes, overdue work and the next seven calendar days.
 */
export function TodaySection() {
  const { outlineFor } = useCourseSources();
  const { now, locale, calendarReady, formattedToday, tasks, doneIds, doneLabelFor, toggleTaskCompletion, hasSavedImport } = useCalendar();
  const todo = useMemo(() => buildTodo(tasks, doneIds, now), [tasks, doneIds, now]);
  const upcoming = todo.open.today.length + todo.open.tomorrow.length + todo.open.week.length;

  const demo = calendarReady && !hasSavedImport;
  const counts = { today: todo.open.today.length, overdue: todo.open.overdue.length, week: upcoming };

  return (
    <div className="today">
      <div className="today-summary">
        <div className="today-date">
          <span className="today-calendar" aria-hidden="true">{calendarReady ? now.getDate() : null}</span>
          <div>
            <h1 className="font-display">{t(locale, "nav.today")}</h1>
            <p suppressHydrationWarning>{formattedToday}</p>
          </div>
          {demo && <span className="today-count">{t(locale, "actions.demoPreview")}</span>}
        </div>
        {calendarReady && (
          <>
            <p className="sr-only" aria-live="polite">{t(locale, "today.summary", counts)}</p>
            <div className="today-stats" aria-hidden="true">
              <div><strong className="today-highlight">{counts.today}</strong>{t(locale, "today.dueToday")}</div>
              <div><strong className={counts.overdue ? "today-overdue" : undefined}>{counts.overdue}</strong>{t(locale, "todo.overdue")}</div>
              <div><strong>{counts.week}</strong>{t(locale, "today.nextSeven")}</div>
            </div>
          </>
        )}
      </div>
      {demo && <FirstRun />}
      <AiPlanBanner />

      <div className="today-columns">
        <section className="today-panel today-agenda" aria-labelledby="due-heading">
          <div className="today-panel-head">
            <h2 id="due-heading">
              <ListChecks size={20} aria-hidden />
              {t(locale, "today.dueTitle")}
            </h2>
            <Link href="/tasks" className="tap-link today-link">
              {t(locale, "today.allTasks")}<ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          {!calendarReady ? (
            <ListSkeleton label={t(locale, "common.loading")} />
          ) : upcoming === 0 && counts.overdue === 0 ? (
            <div className="today-empty" role="status">
              <Check size={17} aria-hidden />
              {t(locale, "today.nothingDue")}
            </div>
          ) : (
            DUE.map(({ key, title }) => {
              const group = todo.open[key];
              if (!group.length) return null;
              return (
                <div key={key} className="today-group" data-period={key}>
                  <h3>{t(locale, title)}<span>{group.length}</span></h3>
                  {group.map((task) => (
                    <TaskCard
                      key={task.id}
                      agenda
                      task={task}
                      outlineFor={outlineFor}
                      group="week"
                      now={now}
                      completed={false}
                      doneLabel={doneLabelFor(task.id)}
                      timeLabel={dueLabel(task, locale)}
                      overdue={key === "overdue"}
                      onToggleComplete={toggleTaskCompletion}
                      locale={locale}
                    />
                  ))}
                </div>
              );
            })
          )}
        </section>
        <ChangesSection preview />
      </div>
    </div>
  );
}
