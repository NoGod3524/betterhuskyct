"use client";

import Link from "next/link";
import { useCalendar } from "@/components/calendar-provider";
import { t } from "@/lib/i18n";

export default function RouteError({ reset }: { reset: () => void }) {
  const { locale } = useCalendar();
  return (
    <section role="alert" className="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6" aria-labelledby="route-error-heading">
      <h1 id="route-error-heading" className="font-display text-xl font-semibold text-[var(--ink)]">{t(locale, "errors.pageTitle")}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm font-semibold">
        <button type="button" className="min-h-11 rounded-lg bg-[var(--navy)] px-4 text-white" onClick={reset}>{t(locale, "errors.tryAgain")}</button>
        <Link href="/" className="tap-link text-[var(--link)] hover:underline">{t(locale, "nav.dashboard")}</Link>
      </div>
    </section>
  );
}
