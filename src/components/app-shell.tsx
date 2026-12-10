"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  BellOff,
  BellRing,
  FileUp,
  Monitor,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";

import { AppFooter } from "@/components/app-footer";
import { MobileNav } from "@/components/mobile-nav";
import { NAV_ITEMS } from "@/components/nav-items";
import { SyncBanner } from "@/components/sync-banner";
import { useCalendar } from "@/components/calendar-provider";
import { browserStorage } from "@/lib/browser-storage";
import { t } from "@/lib/i18n";
import { applyTheme, nextTheme, readTheme, saveTheme, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

/**
 * The theme choice, read from this browser's storage. The server has no
 * storage and renders "system"; the browser then reads the real choice, so
 * the first paint never disagrees with the server's markup.
 */
const themeListeners = new Set<() => void>();
function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      applyTheme(readTheme(browserStorage()), document.documentElement);
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function useTheme(): [Theme, (theme: Theme) => void] {
  const [sessionTheme, setSessionTheme] = useState<Theme | null>(null);
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => readTheme(browserStorage()),
    () => "system" as Theme,
  );
  const choose = (next: Theme) => {
    setSessionTheme(saveTheme(next, browserStorage()) ? null : next);
    applyTheme(next, document.documentElement);
    for (const listener of themeListeners) listener();
  };
  return [sessionTheme ?? theme, choose];
}

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

/** True when a drag is carrying files rather than text or a link. */
function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

/**
 * Persistent chrome: the sidebar and the top header. It is rendered once by the
 * root layout, so the language toggle, reminder toggle, and navigation stay
 * mounted while the routed content below them changes.
 */
export function AppShell({
  version,
  children,
}: {
  version: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [theme, chooseTheme] = useTheme();
  const ThemeIcon = THEME_ICONS[theme];
  const {
    locale,
    changeLocale,
    remindersEnabled,
    toggleReminders,
    hasSavedImport,
    calendarName,
    formattedImportedAt,
    restoredFromStorage,
    isImported,
    subscriptions,
    importCalendarFiles,
    storageIssue,
  } = useCalendar();
  const [isDroppingFile, setIsDroppingFile] = useState(false);
  // Drag events fire per element as the pointer moves, so a plain boolean
  // flickers. Counting enters and leaves keeps the overlay steady.
  const dragDepth = useRef(0);
  const importFiles = useRef(importCalendarFiles);

  useEffect(() => {
    importFiles.current = importCalendarFiles;
  }, [importCalendarFiles]);

  /**
   * Accept a dropped calendar anywhere on the page.
   *
   * Aiming at one dashed rectangle is a small thing to ask and a real one to
   * miss, so the whole window is a target — including the routes that have no
   * import card on them.
   */
  useEffect(() => {
    function onDragEnter(event: DragEvent) {
      if (!carriesFiles(event)) return;
      dragDepth.current += 1;
      setIsDroppingFile(true);
    }

    function onDragOver(event: DragEvent) {
      if (!carriesFiles(event)) return;
      // Without this the browser navigates away and opens the file itself.
      event.preventDefault();
    }

    function onDragLeave(event: DragEvent) {
      if (!carriesFiles(event)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setIsDroppingFile(false);
    }

    function onDrop(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      dragDepth.current = 0;
      setIsDroppingFile(false);
      void importFiles.current(Array.from(event.dataTransfer?.files ?? []));
    }

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  return (
    <main className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {isDroppingFile && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-[var(--c-081f3a)]/45 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-white/70 px-12 py-9 text-center text-white">
            <FileUp size={30} className="mx-auto" />
            <p className="font-display mt-3 text-xl font-semibold">
              {t(locale, "file.dropActive")}
            </p>
            <p className="mt-1 text-sm text-blue-100/85">
              {t(locale, "file.dropAnywhere")}
            </p>
          </div>
        </div>
      )}
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)] px-5 py-7 lg:flex">
          <div className="flex items-center gap-3 px-2">
            <div className="grid size-10 place-items-center rounded-xl bg-[var(--navy)] text-white shadow-[0_8px_24px_rgba(8,31,58,0.18)]">
              <Sparkles size={19} strokeWidth={2.2} />
            </div>
            <div>
              <p className="font-display text-lg font-semibold tracking-[-0.02em]">{t(locale, "app.name")}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                {t(locale, "app.subtitle")}
              </p>
            </div>
          </div>

          <nav className="mt-12 space-y-2" aria-label={t(locale, "nav.main")}>
            {NAV_ITEMS.map(({ href, key, Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`nav-item${active ? " nav-item-active" : ""}`}
                >
                  <Icon size={18} />{t(locale, key)}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl bg-[var(--navy)] p-4 text-white">
            <p className="text-sm font-semibold">
              {hasSavedImport
                ? calendarName ??
                  (subscriptions.length === 1
                    ? t(locale, "sidebar.calendarConnected")
                    : t(locale, "sidebar.calendarCount", {
                        count: subscriptions.length,
                      }))
                : t(locale, "sidebar.demoCalendar")}
            </p>
            <p className="mt-1 text-xs leading-5 text-blue-100/75">
              {hasSavedImport
                ? t(locale, "sidebar.importedDescription")
                : t(locale, "sidebar.connectDescription")}
            </p>
            {formattedImportedAt && (
              <p className="mt-2 text-[11px] text-blue-100/85">
                {t(locale, "sidebar.lastImported", { value: formattedImportedAt })}
              </p>
            )}
            {restoredFromStorage && (
              <p className="mt-1 text-[11px] text-blue-100/85">
                {t(locale, "sidebar.restoredFromStorage")}
              </p>
            )}
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[var(--c-9ec5ff)]">
              <span className="size-2 rounded-full bg-[var(--c-68d59b)]" />
              {isImported
                ? t(locale, "sidebar.statusImported")
                : hasSavedImport
                  ? t(locale, "sidebar.statusSavedAvailable")
                  : t(locale, "sidebar.statusReady")}
            </div>
          </div>

        </aside>

        <section className="flex min-w-0 flex-1 flex-col px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-7 lg:px-10 lg:py-8">
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 lg:hidden">
              <div className="grid size-10 place-items-center rounded-xl bg-[var(--navy)] text-white">
                <Sparkles size={18} />
              </div>
              <span className="font-display hidden text-lg font-semibold sm:inline">{t(locale, "app.name")}</span>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <div
                role="group"
                aria-label={t(locale, "language.label")}
                className="hidden items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 text-xs font-semibold sm:flex"
              >
                <button
                  type="button"
                  onClick={() => changeLocale("en")}
                  aria-pressed={locale === "en"}
                  aria-label={t(locale, "language.switchToEnglish")}
                  className={`rounded-full px-3 py-1.5 transition ${
                    locale === "en"
                      ? "bg-[var(--navy)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--c-172b41)]"
                  }`}
                >
                  {t(locale, "language.english")}
                </button>
                <button
                  type="button"
                  onClick={() => changeLocale("zh-CN")}
                  aria-pressed={locale === "zh-CN"}
                  aria-label={t(locale, "language.switchToChinese")}
                  className={`rounded-full px-3 py-1.5 transition ${
                    locale === "zh-CN"
                      ? "bg-[var(--navy)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--c-172b41)]"
                  }`}
                >
                  {t(locale, "language.chinese")}
                </button>
              </div>
              <button
                type="button"
                onClick={() => changeLocale(locale === "en" ? "zh-CN" : "en")}
                aria-label={t(locale, locale === "en" ? "language.switchToChinese" : "language.switchToEnglish")}
                className="whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] sm:hidden"
              >
                {t(locale, locale === "en" ? "language.chinese" : "language.english")}
              </button>
              <button
                type="button"
                onClick={() => chooseTheme(nextTheme(theme))}
                aria-label={t(locale, "theme.toggle", { mode: t(locale, `theme.${theme}`) })}
                title={t(locale, "theme.toggle", { mode: t(locale, `theme.${theme}`) })}
                className="tap-icon grid size-9 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition hover:text-[var(--ink)]"
              >
                <ThemeIcon size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  void toggleReminders();
                }}
                aria-pressed={remindersEnabled}
                aria-label={t(locale, "reminders.toggleLabel")}
                title={
                  remindersEnabled
                    ? t(locale, "reminders.on")
                    : t(locale, "reminders.off")
                }
                className={`tap-icon grid size-9 shrink-0 place-items-center rounded-full border transition ${
                  remindersEnabled
                    ? "border-[var(--navy)] bg-[var(--navy)] text-white"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--c-172b41)]"
                }`}
              >
                {remindersEnabled ? <BellRing size={16} /> : <BellOff size={16} />}
              </button>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold">{t(locale, "header.studentName")}</p>
                <p className="text-xs text-[var(--muted)]">{t(locale, "header.privateDashboard")}</p>
              </div>
              <div className="hidden size-10 place-items-center rounded-full bg-[var(--c-dbe8ff)] text-sm font-bold text-[var(--c-1851a5)] sm:grid">
                HS
              </div>
            </div>
          </header>

          <SyncBanner />
          {storageIssue ? (
            <p role="status" className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)]">
              {t(locale, "common.storageIssue")}
            </p>
          ) : null}
          {/* Keyed by the route, so each page arrives with its own fade. */}
          <div key={pathname} className="page-enter flex-1">
            {children}
          </div>
          <AppFooter version={version} />
        </section>
      </div>
      <MobileNav pathname={pathname} locale={locale} />
    </main>
  );
}
