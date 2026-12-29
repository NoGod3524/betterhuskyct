"use client";

import { useCalendar } from "@/components/calendar-provider";
import { openSyncCenter } from "@/components/sync-center";
import { t } from "@/lib/i18n";

/** Says the page is showing examples until the first sync, with the way to replace them. */
export function DemoNote() {
  const { locale } = useCalendar();
  return (
    <p className="bh-demo">
      <span>
        <span className="bh-count">{t(locale, "actions.demoPreview")}</span>
        {t(locale, "demo.sectionNote")}
      </span>
      <button type="button" onClick={openSyncCenter} className="tap-link font-semibold text-[var(--link)] hover:underline">
        {t(locale, "demo.syncCta")}
      </button>
    </p>
  );
}
