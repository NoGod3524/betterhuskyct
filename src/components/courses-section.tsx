"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, Clock3 } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { useCalendar } from "@/components/calendar-provider";
import { TermPicker } from "@/components/term-picker";
import { withTerm } from "@/lib/terms";
import { ListSkeleton } from "@/components/list-skeleton";
import { openSyncCenter } from "@/components/sync-center";
import { dueLabel } from "@/components/todo-section";
import { useCourseList, type CourseSummary } from "@/components/use-course-list";
import { coursePath } from "@/lib/course-key";
import { formatPoints } from "@/lib/grades";
import { t } from "@/lib/i18n";

function CourseCard({ course }: { course: CourseSummary }) {
  const { locale, scope } = useCalendar();
  const facts = [
    t(locale, "courses.open", { count: course.open }),
    course.announcements > 0 ? t(locale, "courses.announcements", { count: course.announcements }) : null,
    course.files > 0 ? t(locale, "courses.files", { count: course.files }) : null,
    course.percent !== null ? t(locale, "grades.percent", { percent: formatPoints(course.percent) }) : null,
  ].filter(Boolean);
  return (
    <Link href={withTerm(coursePath(course.key), scope.selected)} className="bh-panel bh-tile group">
      <span className="flex items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full bg-[var(--blue)]" style={course.color ? { backgroundColor: course.color } : undefined} aria-hidden />
        <span className="bh-tile-title">{course.key}</span>
      {course.unread > 0 ? (
        <span className="rounded-full bg-[var(--warning-soft)] px-1.5 text-[11px] font-semibold tabular-nums text-[var(--warning)]" aria-label={t(locale, "changes.unreadCount", { count: course.unread })}>
          {course.unread}
        </span>
      ) : null}
        <ChevronRight size={17} className="ml-auto shrink-0 text-[var(--muted)] group-hover:text-[var(--link)]" aria-hidden />
      </span>
      <span className="mt-1 block text-sm text-[var(--muted)]">{facts.join(" · ")}</span>
      {course.next ? (
        <span className="bh-next">
          <span className="text-xs text-[var(--muted)]">{t(locale, "courses.next")}</span>
          <span className="font-medium">{course.next.title}</span>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
            <Clock3 size={13} aria-hidden />{dueLabel(course.next, locale)}
          </span>
        </span>
      ) : null}
    </Link>
  );
}

/** Every course, one card each: what is new, what is due next, and the way into its own page. */
export function CoursesSection() {
  const { locale, hasSavedImport } = useCalendar();
  const { ready, courses, available } = useCourseList();

  return (
    <section className="bh-page" aria-labelledby="courses-heading">
      <PageHeader
        icon={BookOpen}
        id="courses-heading"
        title={<>
          {t(locale, "nav.courses")}
          {ready && !hasSavedImport && courses.length > 0 && (
            <span className="bh-count">{t(locale, "actions.demoPreview")}</span>
          )}
        </>}
        description={t(locale, "courses.intro")}
      />
      {ready && available.length > 0 && <TermPicker available={available} />}

      {!ready ? (
        <ListSkeleton label={t(locale, "common.loading")} />
      ) : courses.length === 0 && available.length > 0 ? (
        <p className="mt-5 text-sm text-[var(--muted)]">{t(locale, "terms.empty")}</p>
      ) : courses.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] p-6">
          <p className="text-sm font-semibold">{t(locale, "courses.emptyTitle")}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{t(locale, "courses.emptyBody")}</p>
          <button type="button" onClick={openSyncCenter} className="tap-link mt-3 inline-flex text-sm font-semibold text-[var(--link)] hover:underline">
            {t(locale, "grades.emptyCta")}
          </button>
        </div>
      ) : (
        <div className="bh-tiles">
          {courses.map((course) => (
            <CourseCard key={course.key} course={course} />
          ))}
        </div>
      )}
    </section>
  );
}
