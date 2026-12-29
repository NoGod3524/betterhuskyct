"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { AnnouncementsSection } from "@/components/announcements-section";
import { useCalendar } from "@/components/calendar-provider";
import { termName } from "@/components/term-picker";
import { withTerm } from "@/lib/terms";
import { ChangesSection } from "@/components/changes-section";
import { CourseOutlineLink } from "@/components/course-outline-link";
import { GradesSection } from "@/components/grades-section";
import { ListSkeleton } from "@/components/list-skeleton";
import { MaterialsSection } from "@/components/materials-section";
import { TodoList } from "@/components/todo-section";
import { useCourseList, type CourseSummary } from "@/components/use-course-list";
import { COURSE_TABS, courseSlug, isCourseTab, type CourseTab } from "@/lib/course-key";
import { t, type TranslationKey } from "@/lib/i18n";

const TAB_LABELS: Record<CourseTab, TranslationKey> = {
  activity: "course.tab.activity",
  tasks: "course.tab.tasks",
  announcements: "nav.announcements",
  materials: "nav.materials",
  grades: "nav.grades",
};

function badgeFor(tab: CourseTab, course: CourseSummary): number {
  if (tab === "activity") return course.unread;
  if (tab === "tasks") return course.open;
  return 0;
}

/**
 * One course on one page: what changed in it, its work, announcements, files and grades, as tabs.
 * The tab is in the address (?tab=grades), so a change can link straight to it and Back works.
 */
export function CoursePage({ slug, summariesEnabled }: { slug: string; summariesEnabled: boolean }) {
  const { locale, scope, terms } = useCalendar();
  const { ready, courses, outlineFor } = useCourseList();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = params.get("tab");
  const tab: CourseTab = isCourseTab(requested) ? requested : "activity";
  const course = courses.find((entry) => courseSlug(entry.key) === slug) ?? null;

  const back = (
    <Link href={withTerm("/courses", scope.selected)} className="tap-link inline-flex items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--ink)]">
      <ArrowLeft size={14} aria-hidden />
      {t(locale, "nav.courses")}
    </Link>
  );

  if (!ready) {
    return (
      <div className="mt-6">
        {back}
        <ListSkeleton label={t(locale, "common.loading")} />
      </div>
    );
  }
  if (!course) {
    return (
      <div className="mt-6">
        {back}
        <div className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] p-6">
          <h1 className="text-base font-semibold">{t(locale, "course.notFound")}</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="bh-page">
      <div className="mb-2">{back}</div>
      <PageHeader
        icon={BookOpen}
        title={<>
          <span className="size-3 shrink-0 rounded-full bg-[var(--blue)]" style={course.color ? { backgroundColor: course.color } : undefined} aria-hidden />
          {course.key}
        </>}
        description={scope.selected && (
          terms.archived[scope.selected] ? t(locale, "terms.archived", { term: termName(locale, scope.selected) }) : termName(locale, scope.selected)
        )}
      >
        <CourseOutlineLink href={outlineFor(course.key)} locale={locale} />
      </PageHeader>

      <div role="tablist" aria-label={course.key} className="bh-tabs mt-4">
        {COURSE_TABS.map((name) => {
          const active = name === tab;
          const badge = badgeFor(name, course);
          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => router.replace(withTerm(name === "activity" ? pathname : `${pathname}?tab=${name}`, scope.selected), { scroll: false })}
              className="tap-link bh-tab"
            >
              {t(locale, TAB_LABELS[name])}
              {badge > 0 ? <span className="text-xs tabular-nums text-[var(--muted)]">{badge}</span> : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={t(locale, TAB_LABELS[tab])} key={tab}>
        {tab === "activity" ? (
          <ChangesSection course={course.key} />
        ) : tab === "tasks" ? (
          <TodoList course={course.key} outlineFor={outlineFor} />
        ) : tab === "announcements" ? (
          <AnnouncementsSection course={course.key} summariesEnabled={summariesEnabled} />
        ) : tab === "materials" ? (
          <MaterialsSection course={course.key} />
        ) : (
          <GradesSection course={course.key} />
        )}
      </div>
    </div>
  );
}
