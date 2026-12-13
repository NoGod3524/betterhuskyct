"use client";

import { CalendarPlus } from "lucide-react";
import { useCalendar } from "@/components/calendar-provider";
import { usePhone } from "@/lib/use-in-browser";
import { t } from "@/lib/i18n";

/** A fresh phone needs the desktop instructions before it has deadlines of its own. */
export function PhoneCalendar({ onExport }: { onExport?: () => void }) {
  const { locale, canExportCalendar, exportCalendar } = useCalendar();
  const phone = usePhone();
  return (
    <div className="rounded-xl bg-[var(--accent-soft)] p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <CalendarPlus size={16} aria-hidden />
        {t(locale, "phone.calendar")}
      </h3>
      <p className="mt-2 text-sm leading-5">
        {t(locale, canExportCalendar ? "phone.fromHere" : phone ? "phone.fromComputer" : "phone.emptyDesktop")}
      </p>
      {canExportCalendar && (
        <button type="button" className="btn btn-primary mt-3" onClick={() => { exportCalendar(); onExport?.(); }}>
          {t(locale, "phone.export")}
        </button>
      )}
      <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{t(locale, "phone.reminders")}</p>
    </div>
  );
}
