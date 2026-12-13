import { ExternalLink } from "lucide-react";

import { t, type Locale } from "@/lib/i18n";

export function CourseOutlineLink({ href, locale }: { href: string | null; locale: Locale }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="tap-link inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[var(--link)] hover:underline"
    >
      {t(locale, "course.openInHuskyct")}
      <ExternalLink size={12} aria-hidden />
    </a>
  );
}
