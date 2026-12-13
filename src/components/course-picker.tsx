"use client";

import { useCalendar } from "@/components/calendar-provider";
import { MAX_CODE_LENGTH, type CourseChoice } from "@/lib/courses";
import { t } from "@/lib/i18n";

export function CoursePicker({ value, onChange, className }: {
  value: CourseChoice;
  onChange: (value: CourseChoice) => void;
  className: string;
}) {
  const { locale, courses } = useCalendar();
  const adding = value !== null && typeof value === "object";
  return (
    <>
      <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
        {t(locale, "course.rowLabel")}
        <select
          className={className}
          value={adding ? "__new" : value === null ? "__none" : value ?? ""}
          onChange={(event) => {
            const pick = event.target.value;
            onChange(pick === "__new" ? { code: "" } : pick === "__none" ? null : pick || undefined);
          }}
        >
          <option value="">{t(locale, "course.automatic")}</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code.trim() || t(locale, "course.untitled")}{course.component ? " · " + course.component : ""}
            </option>
          ))}
          <option value="__new">{t(locale, "course.enterCode")}</option>
          <option value="__none">{t(locale, "course.none")}</option>
        </select>
      </label>
      {adding && (
        <input className={className} aria-label={t(locale, "course.codeLabel")}
          placeholder={t(locale, "course.codePlaceholder")} maxLength={MAX_CODE_LENGTH}
          value={value.code} onChange={(event) => onChange({ code: event.target.value })} />
      )}
    </>
  );
}
