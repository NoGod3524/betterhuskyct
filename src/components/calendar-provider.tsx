"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { isDeadline } from "@/lib/calendar-types";
import type { CalendarImportResult, CalendarTask, TaskGroup } from "@/lib/calendar-types";
import {
  clearAnnouncements,
  restoreAnnouncements,
  saveAnnouncements,
  sortAnnouncements,
  type Announcement,
} from "@/lib/announcements";
import {
  addSubscription,
  addSubscriptions,
  clearSubscriptions,
  latestImportAt,
  mergeTasks,
  removeSubscription as removeSubscriptionFrom,
  restoreRememberSource,
  restoreSubscriptions,
  saveRememberSource,
  saveSubscriptions,
  taskOwnerIndex,
  ticksForTasks,
  updateSubscription,
  MAX_SUBSCRIPTIONS,
  type Subscription,
} from "@/lib/subscriptions";
import { CalendarFileError, readCalendarFile } from "@/lib/calendar-file";
import { createCalendarRefresher } from "@/lib/calendar-refresh";
import { watchClock } from "@/lib/clock";
import { requestCalendarImport, type ImportRequest } from "@/lib/import-client";
import {
  buildSyncPayload,
  decodeSyncPayload,
  encodeSyncPayload,
  readSyncFragment,
  syncLink,
  type SyncPayload,
} from "@/lib/sync";
import { planSyncApply } from "@/lib/sync-apply";
import {
  clearCompletedTaskIds,
  restoreCompletedTaskIds,
  saveCompletedTaskIds,
  type CompletionSource,
} from "@/lib/completion-storage";
import { createDemoTasks, groupTasks } from "@/lib/calendar-view";
import {
  restoreEffortMap,
  saveEffortMap,
  withEffort,
  type EffortLevel,
  type EffortMap,
} from "@/lib/effort";
import { isCourseCatalogueLoaded, loadCourseCatalogue } from "@/lib/course-catalogue";
import { buildPlan, type Plan } from "@/lib/plan";
import {
  EMPTY_COURSE_BOOK,
  addCourse as addCourseToBook,
  assignTaskCourse,
  clearCourseBook,
  clearTaskCourse,
  courseIdForTask,
  resolveTaskCourse,
  removeCourse as removeCourseFromBook,
  restoreCourseBook,
  saveCourseBook,
  setDefaultCourse as setDefaultInBook,
  updateCourse as updateCourseInBook,
  type Course,
  type CourseBook,
  type CourseComponent,
  type CourseLabel,
  type TaskCourse,
} from "@/lib/courses";
import { computeInsights, type Insights } from "@/lib/insights";
import {
  dueSoonTasks,
  DEFAULT_REMINDER_STATE,
  reminderSignature,
  restoreReminderState,
  saveReminderState,
  shouldNotify,
  type ReminderState,
} from "@/lib/reminders";
import { CSV_BOM, exportFileName, tasksToCsv } from "@/lib/export";
import {
  DEFAULT_LOCALE,
  intlLocale,
  restoreLocale,
  saveLocale,
  t,
  type Locale,
} from "@/lib/i18n";

type CalendarContextValue = {
  now: Date;
  locale: Locale;
  changeLocale: (nextLocale: Locale) => void;
  ready: boolean;
  storageIssue: boolean;

  tasks: CalendarTask[];
  importedTasks: CalendarTask[];
  importedCompletedIds: ReadonlySet<string>;
  completedIds: Set<string>;
  toggleTaskCompletion: (taskId: string) => void;
  groups: TaskGroup[];
  visibleCount: number;
  dueSoon: CalendarTask[];

  efforts: EffortMap;
  setTaskEffort: (taskId: string, level: EffortLevel) => void;
  courses: Course[];
  addCourse: (code: string, component: CourseComponent | null) => void;
  editCourse: (
    courseId: string,
    patch: { code?: string; component?: CourseComponent | null },
  ) => void;
  dropCourse: (courseId: string) => void;
  setDefaultCourse: (courseId: string | null) => void;
  setTaskCourse: (taskId: string, courseId: string | null) => void;
  followDefaultCourse: (taskId: string) => void;
  courseIdForTask: (taskId: string) => string | null | undefined;
  courseLabelFor: (task: CalendarTask) => CourseLabel | null;
  taskCourseFor: (task: CalendarTask) => TaskCourse;
  plan: Plan;

  insights: Insights;
  completionPercent: number;
  busiestDay: number;
  busiestWeek: number;
  busiestCourse: number;
  formattedToday: string;

  calendarName: string | null;
  formattedImportedAt: string | null;
  isImported: boolean;
  hasSavedImport: boolean;
  restoredFromStorage: boolean;

  subscriptions: Subscription[];
  canAddSubscription: boolean;
  importCourseId: string;
  setImportCourseId: (value: string) => void;
  addFeedCourse: (subscriptionId: string, courseId: string | null) => void;
  dropSubscription: (subscriptionId: string) => void;
  refreshSubscription: (subscriptionId: string) => Promise<void>;

  calendarUrl: string;
  setCalendarUrl: (value: string) => void;
  isLoading: boolean;
  notice: string | null;
  error: string | null;
  handleImport: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  importCalendarFiles: (files: File[]) => Promise<void>;
  restoreDemo: () => void;
  restoreSavedImport: () => void;
  clearSavedData: () => void;
  exportTasks: () => void;

  remindersEnabled: boolean;
  toggleReminders: () => Promise<void>;

  rememberSource: boolean;
  toggleRememberSource: () => void;

  /** A link from another device, waiting for the user to accept it. */
  pendingSync: SyncPayload | null;
  applyPendingSync: () => void;
  dismissPendingSync: () => void;
  /** The generated link, once the user has asked for one. */
  outgoingSyncLink: string | null;
  createSyncLink: () => Promise<void>;
  isPackingSync: boolean;
  syncError: string | null;

  /** Course announcements, newest first. Empty until a helper sends some. */
  announcements: Announcement[];
  clearAnnouncements: () => void;
};

const CalendarContext = createContext<CalendarContextValue | null>(null);
type CompletionSets = Record<CompletionSource, Set<string>>;

export function useCalendar(): CalendarContextValue {
  const value = useContext(CalendarContext);
  if (!value) {
    throw new Error("useCalendar must be used inside <CalendarProvider>");
  }
  return value;
}

/**
 * Holds every piece of calendar state for the whole app.
 *
 * It lives in the root layout rather than in a page so that navigating between
 * routes does not remount it: the imported tasks, completion state, language,
 * and reminder settings all survive navigation without a flash of demo data or
 * a repeated auto-refresh request.
 *
 * HuskyCT issues one feed per course, so the app holds a *list* of them and
 * renders the union. The cache in each subscription is what the pages read; the
 * URL is only kept when the user opted in, which is what makes a refresh
 * possible on the next visit.
 */
export function CalendarProvider({
  initialNow,
  children,
}: {
  initialNow: string;
  children: ReactNode;
}) {
  const [now, setNow] = useState(() => new Date(initialNow));
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [ready, setReady] = useState(false);
  const [storageIssue, setStorageIssue] = useState(false);
  const [calendarUrl, setCalendarUrl] = useState("");
  const [importCourseId, setImportCourseId] = useState("");
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  // Course announcements. They arrive by sync only — the app never fetches
  // HuskyCT itself — so this is empty on a device that has never been sent any.
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  // True while the demo data is what the pages show, either because nothing has
  // been imported yet or because the user asked for the demo back.
  const [demoMode, setDemoMode] = useState(true);
  const [restoredFromStorage, setRestoredFromStorage] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completionSets, setCompletionSets] = useState<CompletionSets>(() => ({ demo: new Set(), imported: new Set() }));
  const completionRef = useRef(completionSets);
  // Task id -> how much work the user says it is. Defaults to "medium".
  const [efforts, setEfforts] = useState<EffortMap>({});
  const effortsRef = useRef(efforts);
  // Every course the user has named, plus the per-task overrides. A Blackboard
  // feed never labels a graded item with its course, and one feed can hold
  // several courses, so this cannot be a single label.
  const [courseBook, setCourseBook] = useState<CourseBook>(EMPTY_COURSE_BOOK);
  const courseBookRef = useRef(courseBook);
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  // The "what did we already notify about" log is bookkeeping for an external
  // system (localStorage), not rendered state, so it lives in a ref.
  const reminderLog = useRef<{
    lastSignature: string | null;
    lastNotifiedAt: string | null;
  }>({ lastSignature: null, lastNotifiedAt: null });
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  // Opt-in only: when false, a feed URL is never written to storage.
  const [rememberSource, setRememberSource] = useState(false);
  const rememberSourceRef = useRef(false);
  const calendarGeneration = useRef(0);
  const importPending = useRef(false);
  const [refreshFeed] = useState(createCalendarRefresher);
  // Mirrors `subscriptions` for async work, which would otherwise close over a
  // stale value between awaits.
  const subscriptionsRef = useRef<Subscription[]>([]);
  // The same, for the announcement list when a sync link is packed.
  const announcementsRef = useRef<Announcement[]>([]);
  // A link from another device is offered, never applied on its own.
  const [pendingSync, setPendingSync] = useState<SyncPayload | null>(null);
  const [outgoingSyncLink, setOutgoingSyncLink] = useState<string | null>(null);
  const [isPackingSync, setIsPackingSync] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const hasSubscriptions = subscriptions.length > 0;
  const isImported = hasSubscriptions && !demoMode;

  const accessStorage = useCallback(function access<T>(fn: (storage: Storage) => T, fallback: T): T {
    try {
      return fn(window.localStorage);
    } catch {
      setStorageIssue(true);
      return fallback;
    }
  }, []);

  function updateCompletionSets(next: CompletionSets) {
    completionRef.current = next;
    setCompletionSets(next);
  }

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function changeLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    accessStorage((storage) => saveLocale(storage, nextLocale), undefined);
  }

  function commitSubscriptions(next: Subscription[]) {
    subscriptionsRef.current = next;
    setSubscriptions(next);
    accessStorage((storage) => saveSubscriptions(storage, next), undefined);
  }

  function commitAnnouncements(next: Announcement[]) {
    // Sorted once, here, so every consumer sees the same order without each of
    // them having to remember to sort.
    const ordered = sortAnnouncements(next);
    announcementsRef.current = ordered;
    setAnnouncements(ordered);
    accessStorage((storage) => saveAnnouncements(storage, ordered), undefined);
  }

  /**
   * Throws the collected announcements away.
   *
   * There has to be a way out. Sync only ever adds, so without this a term of
   * announcements collected by mistake — or a course the user has finished —
   * would sit on the page until storage was cleared wholesale.
   */
  function dropAnnouncements() {
    commitAnnouncements([]);
    setNotice(t(locale, "announcements.cleared"));
    setError(null);
  }

  /**
   * Everything that must happen after a calendar lands: show the imported data
   * instead of the demo, keep the tick marks that still match a real task, and
   * say how much arrived.
   */
  function applyAddedSubscriptions(next: Subscription[], events: number) {
    commitSubscriptions(next);
    setDemoMode(false);
    setRestoredFromStorage(false);
    setNotice(
      t(
        locale,
        events === 1 ? "notices.importedEvent" : "notices.importedEvents",
        { count: events },
      ),
    );
  }

  function requestImport(payload: ImportRequest, activeLocale = locale) {
    return requestCalendarImport(payload, {
      unavailable: t(activeLocale, "errors.importUnavailable"),
      failed: t(activeLocale, "errors.importFailed"),
    });
  }

  function startImport(): number | null {
    if (importPending.current) return null;
    setError(null);
    setNotice(null);
    if (subscriptionsRef.current.length >= MAX_SUBSCRIPTIONS) {
      setError(t(locale, "errors.tooManyCalendars", { max: MAX_SUBSCRIPTIONS }));
      return null;
    }
    importPending.current = true;
    setIsLoading(true);
    return calendarGeneration.current;
  }

  function finishImport(generation: number) {
    if (generation !== calendarGeneration.current) return;
    importPending.current = false;
    setIsLoading(false);
  }

  function importTargetCourse() {
    return courseBookRef.current.courses.some((course) => course.id === importCourseId) ? importCourseId : null;
  }

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const generation = startImport();
    if (generation === null) return;
    try {
      const result = await requestImport({ url: calendarUrl });
      if (generation !== calendarGeneration.current) return;
      const next = addSubscription(subscriptionsRef.current, result, {
        courseId: importTargetCourse(),
        url: rememberSource && rememberSourceRef.current ? calendarUrl.trim() : null,
      });

      if (next === subscriptionsRef.current) {
        setError(t(locale, "errors.tooManyCalendars", { max: MAX_SUBSCRIPTIONS }));
        return;
      }
      applyAddedSubscriptions(next, result.events.length);
      setCalendarUrl("");
    } catch (caughtError) {
      if (generation === calendarGeneration.current) {
        setError(caughtError instanceof Error ? caughtError.message : t(locale, "errors.importFailed"));
      }
    } finally {
      finishImport(generation);
    }
  }

  /**
   * Imports downloaded `.ics` files.
   *
   * The page reads the file and sends its text to the same parser as link imports.
   */
  async function importCalendarFiles(files: File[]) {
    if (files.length === 0) return;

    const generation = startImport();
    if (generation === null) return;

    try {
      const accepted: Array<{ name: string; result: CalendarImportResult }> = [];
      const skipped: string[] = [];
      let capped = false;
      for (const file of files) {
        if (generation !== calendarGeneration.current) return;
        if (accepted.length >= MAX_SUBSCRIPTIONS - subscriptionsRef.current.length) {
          capped = true;
          break;
        }
        try {
          const { name, icsText } = await readCalendarFile(file);
          if (generation !== calendarGeneration.current) return;
          accepted.push({ name, result: await requestImport({ ics: icsText }) });
        } catch (caughtError) {
          skipped.push(
            caughtError instanceof CalendarFileError &&
              caughtError.problem === "too-large"
              ? t(locale, "errors.fileTooLarge", { name: file.name })
              : file.name,
          );
        }
      }
      if (generation !== calendarGeneration.current) return;

      if (accepted.length === 0) {
        setError(
          capped
            ? t(locale, "errors.tooManyCalendars", { max: MAX_SUBSCRIPTIONS })
            : skipped.length > 0
            ? t(locale, "errors.filesSkipped", { names: skipped.join(", ") })
            : t(locale, "errors.noCalendarFiles"),
        );
        return;
      }

      const next = addSubscriptions(
        subscriptionsRef.current,
        accepted.map((entry) => entry.result),
        {
          courseId: importTargetCourse(),
          name: (index) => accepted[index].name,
        },
      );
      const added = next.length - subscriptionsRef.current.length;
      const events = accepted.slice(0, added).reduce(
        (total, entry) => total + entry.result.events.length,
        0,
      );

      if (added > 0) applyAddedSubscriptions(next, events);

      if (capped || added < accepted.length) {
        setError(t(locale, "errors.tooManyCalendars", { max: MAX_SUBSCRIPTIONS }));
      } else if (skipped.length > 0) {
        setError(t(locale, "errors.filesSkipped", { names: skipped.join(", ") }));
      }
    } finally {
      finishImport(generation);
    }
  }

  function refreshOne(id: string, activeLocale: Locale) {
    return refreshFeed(id, {
      read: () => subscriptionsRef.current,
      write: commitSubscriptions,
      load: (url) => requestImport({ url }, activeLocale),
      failure: t(activeLocale, "errors.importFailed"),
    });
  }

  async function refreshRemembered(initial: Subscription[], activeLocale: Locale) {
    const generation = calendarGeneration.current;
    let failures = 0;
    let imported = 0;
    let updated = 0;
    for (const subscription of initial) {
      if (generation !== calendarGeneration.current) return;
      if (!subscription.url) continue;
      const outcome = await refreshOne(subscription.id, activeLocale);
      if (outcome.kind === "failed") failures++;
      if (outcome.kind === "updated") {
        updated++;
        imported += outcome.events;
      }
    }

    if (generation !== calendarGeneration.current || updated + failures === 0) return;
    setNotice(
      failures === 0
        ? t(activeLocale, "notices.autoRefreshed", { count: imported })
        : t(activeLocale, "notices.autoRefreshFailed"),
    );
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNow(new Date());
      const restoredLocale = accessStorage(restoreLocale, DEFAULT_LOCALE);
      setLocale(restoredLocale);
      const remember = accessStorage(restoreRememberSource, false);
      rememberSourceRef.current = remember;
      setRememberSource(remember);

      const restored = accessStorage(restoreSubscriptions, { subscriptions: [], recoveredFromCorruptData: false });
      subscriptionsRef.current = restored.subscriptions;
      setSubscriptions(restored.subscriptions);
      setDemoMode(restored.subscriptions.length === 0);

      if (restored.subscriptions.length > 0) {
        setRestoredFromStorage(true);
        setNotice(t(restoredLocale, "notices.restoredImported"));
      } else if (restored.recoveredFromCorruptData) {
        setNotice(t(restoredLocale, "notices.corruptDataCleared"));
      }
      updateCompletionSets({
        demo: accessStorage((storage) => restoreCompletedTaskIds(storage, "demo"), new Set<string>()),
        imported: accessStorage((storage) => restoreCompletedTaskIds(storage, "imported"), new Set<string>()),
      });

      const restoredReminders = accessStorage(restoreReminderState, DEFAULT_REMINDER_STATE);
      setRemindersEnabled(restoredReminders.enabled);
      reminderLog.current = {
        lastSignature: restoredReminders.lastSignature,
        lastNotifiedAt: restoredReminders.lastNotifiedAt,
      };
      setNotificationPermission(
        "Notification" in window ? Notification.permission : "unsupported",
      );
      effortsRef.current = accessStorage(restoreEffortMap, {});
      setEfforts(effortsRef.current);
      courseBookRef.current = accessStorage(restoreCourseBook, EMPTY_COURSE_BOOK);
      setCourseBook(courseBookRef.current);

      const restoredAnnouncements = accessStorage(restoreAnnouncements, { announcements: [], recoveredFromCorruptData: false });
      announcementsRef.current = restoredAnnouncements.announcements;
      setAnnouncements(restoredAnnouncements.announcements);

      setReady(true);
      void refreshRemembered(restored.subscriptions, restoredLocale);
    }, 0);

    function retryStaleFeeds() {
      const stale = subscriptionsRef.current.filter((subscription) => subscription.lastError);
      if (stale.length > 0) void refreshRemembered(stale, accessStorage(restoreLocale, DEFAULT_LOCALE));
    }
    window.addEventListener("online", retryStaleFeeds);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", retryStaleFeeds);
    };
    // Restore-on-mount must run exactly once. `refreshRemembered` is recreated
    // on every render, so listing it here would re-run the whole restore on each
    // render instead of once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Offers whatever a sync link in the address bar is carrying.
   *
   * Watches `hashchange` as well as running once on mount, because pasting a
   * link into a browser that already has the app open is a fragment navigation:
   * the page does not reload, so a mount-only read would silently do nothing —
   * which is exactly the flow someone follows on their phone.
   *
   * The payload rides in the fragment, so it is never sent to a server. It is
   * only ever offered; nothing is written until the user accepts it.
   */
  useEffect(() => {
    let latest = 0;
    function offerSyncLink() {
      const change = ++latest;
      const hash = window.location.hash;
      const packed = readSyncFragment(hash);
      setPendingSync(null);
      if (!packed) return;

      const activeLocale = accessStorage(restoreLocale, DEFAULT_LOCALE);
      void decodeSyncPayload(packed).then((payload) => {
        if (change !== latest || hash !== window.location.hash) return;
        if (payload) setPendingSync(payload);
        else setError(t(activeLocale, "sync.unreadable"));
      });
    }

    const initial = window.setTimeout(offerSyncLink, 0);
    window.addEventListener("hashchange", offerSyncLink);
    return () => {
      latest++;
      window.clearTimeout(initial);
      window.removeEventListener("hashchange", offerSyncLink);
    };
  }, [accessStorage]);

  // Keeps `now` moving while the app is open; see `watchClock` for why. The
  // returned cleanup is the effect's, so an unmounted provider stops ticking.
  useEffect(() => watchClock(() => setNow(new Date()), window), []);

  const demoTasks = useMemo(() => createDemoTasks(now), [now]);
  const importedTasks = useMemo(() => mergeTasks(subscriptions), [subscriptions]);
  const tasks = isImported ? importedTasks : demoTasks;
  const completionSource: CompletionSource = isImported ? "imported" : "demo";
  const completedIds = useMemo(() => (
    completionSource === "imported" ? ticksForTasks(completionSets.imported, subscriptions) : completionSets.demo
  ), [completionSource, completionSets, subscriptions]);

  const taskOwners = useMemo(() => taskOwnerIndex(subscriptions), [subscriptions]);
  const feedCourses = useMemo(() => new Map(subscriptions.map(({ id, courseId }) => [id, courseId])), [subscriptions]);

  // The course catalogue is a 62 KB download that only a task with no course of
  // its own (a Blackboard class meeting) can use, so it is fetched when the
  // tasks on screen include one — never for the demo, which names its courses.
  // Labels are read during render, so its arrival is a state change.
  const [catalogueReady, setCatalogueReady] = useState(isCourseCatalogueLoaded);
  const needsCatalogue = useMemo(() => importedTasks.some((task) => !(task.course ?? "").trim()), [importedTasks]);
  useEffect(() => {
    if (!needsCatalogue || catalogueReady) return;
    let cancelled = false;
    function load() {
      void loadCourseCatalogue().then(() => {
        if (!cancelled) setCatalogueReady(true);
      }, () => undefined);
    }
    load();
    window.addEventListener("online", load);
    return () => {
      cancelled = true;
      window.removeEventListener("online", load);
    };
  }, [needsCatalogue, catalogueReady]);

  const taskCourseFor = useCallback((task: CalendarTask) => {
    const owner = taskOwners.get(task.id);
    const courseId = owner ? feedCourses.get(owner) : null;
    return resolveTaskCourse(courseBook, task, courseId, catalogueReady);
  }, [taskOwners, feedCourses, courseBook, catalogueReady]);

  function toggleTaskCompletion(taskId: string) {
    const next = new Set(completionRef.current[completionSource]);
    if (next.has(taskId)) next.delete(taskId);
    else next.add(taskId);
    updateCompletionSets({ ...completionRef.current, [completionSource]: next });
    accessStorage((storage) => saveCompletedTaskIds(storage, completionSource, next), undefined);
  }

  function setReminderEnabled(enabled: boolean) {
    setRemindersEnabled(enabled);
    accessStorage((storage) => saveReminderState(storage, { enabled, ...reminderLog.current }), undefined);
  }

  async function toggleReminders() {
    if (remindersEnabled) {
      setReminderEnabled(false);
      return;
    }

    if (!("Notification" in window)) {
      setError(t(locale, "reminders.unsupported"));
      return;
    }

    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    setNotificationPermission(permission);

    if (permission !== "granted") {
      setError(t(locale, "reminders.denied"));
      return;
    }

    setReminderEnabled(true);
    setError(null);
    setNotice(t(locale, "reminders.enabledNotice"));
  }

  const dueSoon = useMemo(() => dueSoonTasks(tasks, now), [tasks, now]);

  function setTaskEffort(taskId: string, level: EffortLevel) {
    commitEfforts(withEffort(effortsRef.current, taskId, level));
  }

  function commitEfforts(next: EffortMap) {
    effortsRef.current = next;
    setEfforts(next);
    accessStorage((storage) => saveEffortMap(storage, next), undefined);
  }

  /**
   * Course edits are saved on every keystroke, so the code is stored exactly as
   * typed — trimming here would swallow the space in "NRE 1000E".
   */
  function commitCourseBook(next: CourseBook) {
    courseBookRef.current = next;
    setCourseBook(next);
    accessStorage((storage) => saveCourseBook(storage, next), undefined);
  }

  function addCourse(code: string, component: CourseComponent | null) {
    commitCourseBook(addCourseToBook(courseBookRef.current, code, component));
  }

  function editCourse(
    courseId: string,
    patch: { code?: string; component?: CourseComponent | null },
  ) {
    commitCourseBook(updateCourseInBook(courseBookRef.current, courseId, patch));
  }

  function dropCourse(courseId: string) {
    commitCourseBook(removeCourseFromBook(courseBookRef.current, courseId));
  }

  function setDefaultCourse(courseId: string | null) {
    commitCourseBook(setDefaultInBook(courseBookRef.current, courseId));
  }

  function setTaskCourse(taskId: string, courseId: string | null) {
    commitCourseBook(assignTaskCourse(courseBookRef.current, taskId, courseId));
  }

  function followDefaultCourse(taskId: string) {
    commitCourseBook(clearTaskCourse(courseBookRef.current, taskId));
  }

  /** Files a feed under a course, so its rows carry the right label. */
  function addFeedCourse(subscriptionId: string, courseId: string | null) {
    commitSubscriptions(
      updateSubscription(subscriptionsRef.current, subscriptionId, { courseId }),
    );
  }

  function dropSubscription(subscriptionId: string) {
    const next = removeSubscriptionFrom(
      subscriptionsRef.current,
      subscriptionId,
    );
    commitSubscriptions(next);

    if (next.length === 0) {
      setDemoMode(true);
      setRestoredFromStorage(false);
    }
  }

  async function refreshSubscription(subscriptionId: string) {
    const outcome = await refreshOne(subscriptionId, locale);
    if (outcome.kind === "updated") {
      setNotice(t(locale, "notices.importedEvents", { count: outcome.events }));
      setError(null);
    } else if (outcome.kind === "failed") {
      setError(outcome.message);
    }
  }

  /** Drops the `#sync=…` fragment without reloading or navigating. */
  function clearSyncFragment() {
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", `${pathname}${search}`);
  }

  /**
   * Packs everything this device knows into a link the user sends themselves.
   *
   * The feed URL stays behind on purpose: a link that gets pasted into a chat
   * client must not be a password. The events travel instead, which is what lets
   * the second device skip the import entirely.
   */
  async function createSyncLink() {
    const generation = calendarGeneration.current;
    setIsPackingSync(true);
    setSyncError(null);
    try {
      const payload = buildSyncPayload({
        feeds: subscriptionsRef.current.map((subscription) => ({
          name: subscription.name,
          courseId: subscription.courseId,
          importedAt: subscription.importedAt,
          events: subscription.events,
        })),
        completedIds: completionRef.current.imported,
        efforts: effortsRef.current,
        courses: courseBookRef.current,
        announcements: announcementsRef.current,
      });
      const packed = await encodeSyncPayload(payload);
      if (generation !== calendarGeneration.current) return;

      setOutgoingSyncLink(
        syncLink(window.location.origin, window.location.pathname, packed),
      );
    } catch {
      if (generation === calendarGeneration.current) setSyncError(t(locale, "sync.packFailed"));
    } finally {
      if (generation === calendarGeneration.current) setIsPackingSync(false);
    }
  }

  function applyPendingSync() {
    if (!pendingSync) return;

    // Which ticks go into the merge and what the screen shows afterwards are
    // decided by `planSyncApply`; this only writes the result.
    const plan = planSyncApply(
      {
        courses: courseBookRef.current,
        efforts: effortsRef.current,
        subscriptions: subscriptionsRef.current,
        announcements: announcementsRef.current,
        showingImported: isImported,
        ticksOnScreen: completionRef.current[completionSource],
        savedTicks: completionRef.current.imported,
      },
      pendingSync,
    );
    const { merged } = plan;

    commitSubscriptions(merged.subscriptions);
    commitCourseBook(merged.courses);
    // After `commitCourseBook`, so the resolution the merge just did against the
    // merged book is what gets stored rather than a resolution against the old one.
    commitAnnouncements(merged.announcements);
    commitEfforts(merged.efforts);
    updateCompletionSets({ ...completionRef.current, imported: plan.ticksToSave });
    accessStorage((storage) => saveCompletedTaskIds(storage, "imported", plan.ticksToSave), undefined);

    if (plan.showImported) setDemoMode(false);
    setRestoredFromStorage(false);
    setPendingSync(null);
    setOutgoingSyncLink(null);
    clearSyncFragment();
    setError(null);
    setNotice(
      t(locale, "sync.applied", {
        calendars: merged.addedFeeds,
        added: merged.addedEvents,
        updated: merged.updatedEvents,
        tasks: merged.completedIds.size,
        announcements: merged.announcements.length,
      }),
    );
  }

  function dismissPendingSync() {
    setPendingSync(null);
    clearSyncFragment();
  }

  // Recomputed from the current tasks, so the plan always matches the screen.
  const plan = useMemo(
    () => buildPlan(tasks, completedIds, efforts, now),
    [tasks, completedIds, efforts, now],
  );

  // Nudge at most once per set of due tasks, and only while the app is open:
  // without a push server a web page cannot wake itself up in the background.
  useEffect(() => {
    if (!remindersEnabled || notificationPermission !== "granted") return;
    if (dueSoon.length === 0) return;

    const signature = reminderSignature(dueSoon);
    const current: ReminderState = { enabled: true, ...reminderLog.current };
    if (!shouldNotify(current, signature, new Date())) return;

    const title = t(locale, "reminders.notificationTitle");
    const options = {
      body: t(locale, "reminders.notificationBody", { count: dueSoon.length }),
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "huskypilot-due",
    };

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.ready
        .then((registration) => registration.showNotification(title, options))
        .catch(() => undefined);
    } else {
      new Notification(title, options);
    }

    reminderLog.current = {
      lastSignature: signature,
      lastNotifiedAt: new Date().toISOString(),
    };
    accessStorage((storage) => saveReminderState(storage, {
      enabled: true,
      ...reminderLog.current,
    }), undefined);
  }, [remindersEnabled, notificationPermission, dueSoon, locale, accessStorage]);

  const groups = useMemo(() => groupTasks(tasks, now, locale), [tasks, now, locale]);
  // The groups keep class meetings — seeing your day is useful — but the
  // headline says "due", so it counts only the things actually due.
  const visibleCount = groups.reduce(
    (total, group) => total + group.tasks.filter(isDeadline).length,
    0,
  );

  const insights = useMemo(
    () => computeInsights(tasks, completedIds, now),
    [tasks, completedIds, now],
  );
  const busiestDay = Math.max(1, ...insights.nextSevenDays);
  const busiestWeek = Math.max(1, ...insights.byWeek);
  const busiestCourse = Math.max(
    1,
    ...insights.byCourse.map((row) => row.total),
  );
  const completionPercent = Math.round(insights.completionRate * 100);

  const formattedToday = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  const formattedImportedAt = useMemo(() => {
    const latest = latestImportAt(subscriptions);
    if (!latest) return null;
    return new Intl.DateTimeFormat(intlLocale(locale), {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(latest));
  }, [subscriptions, locale]);

  function toggleRememberSource() {
    const next = !rememberSourceRef.current;
    rememberSourceRef.current = next;
    setRememberSource(next);
    accessStorage((storage) => saveRememberSource(storage, next), undefined);
  }

  function restoreDemo() {
    setDemoMode(true);
    setRestoredFromStorage(false);
    setNotice(
      hasSubscriptions
        ? t(locale, "notices.demoRestoredWithSaved")
        : t(locale, "notices.demoRestored"),
    );
    setError(null);
  }

  function clearSavedData() {
    calendarGeneration.current++;
    importPending.current = false;
    setIsLoading(false);
    accessStorage(clearSubscriptions, undefined);
    accessStorage((storage) => clearCompletedTaskIds(storage, "imported"), undefined);
    accessStorage(clearCourseBook, undefined);
    accessStorage(clearAnnouncements, undefined);
    subscriptionsRef.current = [];
    announcementsRef.current = [];
    setSubscriptions([]);
    setAnnouncements([]);
    courseBookRef.current = EMPTY_COURSE_BOOK;
    setCourseBook(EMPTY_COURSE_BOOK);
    commitEfforts({});
    updateCompletionSets({ ...completionRef.current, imported: new Set() });
    setDemoMode(true);
    setRestoredFromStorage(false);
    setOutgoingSyncLink(null);
    setIsPackingSync(false);
    setNotice(t(locale, "notices.savedDataCleared"));
    setError(null);
  }

  /** Download exactly what is on screen, as a spreadsheet-friendly CSV. */
  function exportTasks() {
    const csv = CSV_BOM + tasksToCsv(tasks, completedIds);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = exportFileName(now);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function restoreSavedImport() {
    if (!hasSubscriptions) {
      setNotice(null);
      setError(t(locale, "errors.noSavedImport"));
      return;
    }

    setDemoMode(false);
    setRestoredFromStorage(true);
    setNotice(t(locale, "notices.savedImportRestored"));
    setError(null);
  }

  const calendarName =
    subscriptions.length === 1 ? subscriptions[0].name : null;

  const value: CalendarContextValue = {
    now,
    locale,
    changeLocale,
    ready,
    storageIssue,
    tasks,
    importedTasks,
    importedCompletedIds: completionSets.imported,
    completedIds,
    toggleTaskCompletion,
    groups,
    visibleCount,
    dueSoon,
    efforts,
    setTaskEffort,
    courses: courseBook.courses,
    addCourse,
    editCourse,
    dropCourse,
    setDefaultCourse,
    setTaskCourse,
    followDefaultCourse,
    courseIdForTask: (taskId: string) => courseIdForTask(courseBook, taskId),
    courseLabelFor: (task) => taskCourseFor(task).label,
    taskCourseFor,
    plan,
    insights,
    completionPercent,
    busiestDay,
    busiestWeek,
    busiestCourse,
    formattedToday,
    calendarName,
    formattedImportedAt,
    isImported,
    hasSavedImport: hasSubscriptions,
    restoredFromStorage,
    subscriptions,
    canAddSubscription: subscriptions.length < MAX_SUBSCRIPTIONS,
    importCourseId,
    setImportCourseId,
    addFeedCourse,
    dropSubscription,
    refreshSubscription,
    calendarUrl,
    setCalendarUrl,
    isLoading,
    notice,
    error,
    handleImport,
    importCalendarFiles,
    restoreDemo,
    restoreSavedImport,
    clearSavedData,
    exportTasks,
    remindersEnabled,
    toggleReminders,
    rememberSource,
    toggleRememberSource,
    pendingSync,
    applyPendingSync,
    dismissPendingSync,
    outgoingSyncLink,
    createSyncLink,
    isPackingSync,
    syncError,
    announcements,
    clearAnnouncements: dropAnnouncements,
  };

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}
