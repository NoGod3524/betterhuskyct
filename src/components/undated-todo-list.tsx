"use client";

import { Check, X } from "lucide-react";

import { useAiPlan } from "@/components/ai-plan-provider";
import { courseKey } from "@/lib/course-key";
import { t, type Locale } from "@/lib/i18n";
import { sortUndatedTodos } from "@/lib/undated-todos";

/**
 * The to-dos with no date, as their own group under the dated ones. A tick
 * marks one done and keeps it, struck through, until it is removed; they are
 * few, and a done one is still worth seeing for a while.
 */
export function UndatedTodoList({ locale, course }: { locale: Locale; course: string | null }) {
  const plan = useAiPlan();
  if (!plan) return null;
  const todos = sortUndatedTodos(plan.undated).filter((todo) => !course || courseKey(todo.course) === courseKey(course));
  if (todos.length === 0) return null;
  const open = todos.filter((todo) => !todo.done).length;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="size-2.5 shrink-0 rounded-full bg-[var(--muted)]" />
        <h3 className="font-display font-semibold">{t(locale, "todo.undated")}</h3>
        <span className="grid size-6 place-items-center rounded-full bg-[var(--subtle)] text-xs font-bold text-[var(--muted)]">
          {open}
        </span>
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {todos.map((todo) => (
          <li
            key={todo.id}
            className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
            data-undated={todo.id}
          >
            <button
              type="button"
              onClick={() => plan.toggleUndated(todo.id)}
              aria-pressed={todo.done}
              aria-label={t(locale, todo.done ? "todo.undatedUnmark" : "todo.undatedMark", { title: todo.title })}
              className={`grid size-6 shrink-0 place-items-center rounded-md border transition ${
                todo.done ? "border-[var(--success)] bg-[var(--success)] text-white" : "border-[var(--line)] bg-[var(--surface)]"
              }`}
            >
              {todo.done ? <Check size={14} aria-hidden /> : null}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${todo.done ? "text-[var(--muted)] line-through" : ""}`}>{todo.title}</p>
              {todo.course ? <p className="text-xs text-[var(--muted)]">{todo.course}</p> : null}
              {todo.note ? <p className="mt-1 text-xs text-[var(--muted)]">{todo.note}</p> : null}
            </div>
            <button
              type="button"
              onClick={() => plan.removeUndated(todo.id)}
              aria-label={t(locale, "todo.undatedRemove", { title: todo.title })}
              className="grid size-7 shrink-0 place-items-center rounded-md text-[var(--muted)] transition hover:bg-[var(--subtle)]"
            >
              <X size={15} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
