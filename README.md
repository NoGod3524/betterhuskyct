# BetterHuskyCT

**Your course inbox.** See what changed across your HuskyCT courses, then what is due next. Sync on demand, or let the browser extension check while the app is closed.

**English** | [简体中文](./README.zh.md)

[**Live demo**](https://betterhuskyct.vercel.app/) · [Changelog](./CHANGELOG.md) · [Report an issue](https://github.com/NoGod3524/betterhuskyct/issues)

[![CI](https://github.com/NoGod3524/betterhuskyct/actions/workflows/ci.yml/badge.svg)](https://github.com/NoGod3524/betterhuskyct/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE) ![Price: free](https://img.shields.io/badge/price-free-brightgreen) ![No ads or tracking](https://img.shields.io/badge/ads%20%26%20tracking-none-brightgreen)

![BetterHuskyCT](./public/og.png)

## The promise

BetterHuskyCT is a free, open-source student project, and these are the things it promises.

- **Free.** No price, no paid tier, no ads, no sign-up. Nothing in it will be put behind payment.
- **Open source.** The code is [MIT-licensed](./LICENSE). A version released under it stays open for everyone to use, change and run, whatever happens to this project afterwards.
- **Yours.** What you collect stays in your browser. The helper delivers to your BetterHuskyCT tab; optional background readings wait in the extension until the app receives them. **Back up and restore** exports the app's saved data, so there is no account to lose. It does not export the extension's pending cache or preferences.
- **No tracking, no selling.** The app adds no analytics, advertising or tracking, and nothing it holds is sold or shared. The one time text leaves your browser is when you press **Summarize** or turn on the AI dates; the [privacy page](./PRIVACY.md) says what goes where.

What this does **not** promise, so it is not mistaken for more:

- The AI features run on the free tiers of third-party services. Their limits, terms or availability can change, and the AI features are what would be limited first. Nothing else depends on them.
- HuskyCT changes. When it does, the helper can stop working until it is fixed.
- One student maintains this in spare time. There is no support promise and no timetable.
- The site's address is `betterhuskyct.vercel.app`. If it ever moves, [run your own copy](#getting-started), and download a backup first: browser storage belongs to an address, and **Back up and restore** brings it to the new one.

It runs on free plans: the site on Vercel's free hosting, summaries on the free tiers of Z.ai, Google Gemini and Groq. If it ever cost real money, the AI summaries would be what scales back; everything else runs in your browser and costs nothing to serve. If donations are ever accepted, they will be optional and unlock nothing.

Don't take this on trust: the extension's package is built from this repository by GitHub, and every release carries a checksum and a build attestation anyone can check. See [tools/extension/VERIFY.md](./tools/extension/VERIFY.md). Written October 2026; the history of this section is in git.

## Screenshots

**Overview** — press Sync, then the rolling week.

![Overview route](./public/screenshots/overview.png)

**Tasks** — Today / Tomorrow / This week, with per-course filters and completion.

![Tasks route](./public/screenshots/tasks.png)

The same routes in Chinese: [`overview.zh.png`](./public/screenshots/overview.zh.png) · [`tasks.zh.png`](./public/screenshots/tasks.zh.png)

## Why

Students track deadlines across an LMS, a syllabus, and email. BetterHuskyCT turns what HuskyCT already shows you into a single rolling 7-day list, so "what's due next" is one glance instead of a scavenger hunt.

It is deliberately small and privacy-first: no NetID, no password, no account, and nothing leaves your browser except what you ask an AI model to read.

BetterHuskyCT was built at UConn against HuskyCT (Blackboard), which is the awkward case: it hands out **one feed per course**, and its assignment entries carry no course name. The browser helper reads it from your own signed-in session; see [Getting your deadlines in](#getting-your-deadlines-in).

## Features

- **Courses named for you** — a Blackboard feed titles a class meeting `Environmental Science` and never says which course it is, so the app looks the title up in UConn's public course catalogue and fills in `NRE 1000E` itself. Nothing to configure
- **Several calendars, several courses** — HuskyCT has a feed per course, and a sync brings them all; file each under a course (code plus LEC / DIS / LAB / SEM), and every task shows its course, whether it is a class meeting or an assignment, its room, and the exact due time — with a per-task picker for the rows the default gets wrong
- **Rolling 7-day view** — Today / Tomorrow / This week, grouped and time-sorted
- **Due-soon reminders** — choose Off, 24 hours or 2 hours under System notifications. The desktop extension uses saved deadlines even with both sites closed. Without the extension, export an .ics file from To-do.
- **Works on a phone** — below 1024 px a bar along the bottom reaches every page (four main ones, and a *More* sheet with the rest), buttons and the completion checkbox are finger-sized on a touch screen, and the header fits the width
- **Installable and offline** — add it to a phone's home screen as a PWA and keep reading saved tasks without a connection
- **Announcements** — the browser helper brings your courses' announcements in on the same press as the deadlines, newest first and grouped by course
- **Recent changes** — one page for new or edited announcements, new or moved deadlines, grade changes, newly listed course files, and work HuskyCT marks done. The first reading establishes a baseline; later changes have unread dots and can be marked read. History stays in this browser and its backup, for up to 30 days and 500 entries. Course-file entries mean a file appeared in the directory; its download may still be pending
- **A course inbox at home** — the five newest unread changes appear above Today / Tomorrow / This week, with read controls and a link to the full history
- **Background checks** — the Chrome / Edge extension reads course metadata about every six hours while the browser is running, without opening a HuskyCT tab. New installations start enabled, with a first check after about one minute; an existing saved off setting is preserved. Use the **Sync** button at the top right of every page for an immediate check, and **Settings** (or the toolbar popup) to turn automatic checks off. It uses your existing session, pauses when sign-in expires, and saves updates locally until the app acknowledges them. In Materials, click an uncached file to save it here and download a copy. Full sync saves all available files for offline access. Optional system notifications start off, with a separate permission and per-kind controls; previews may show course names and item titles
- **Course materials** — every course's files, lecture videos, links and tools, sent over by the browser helper and kept in this browser: browse by course and folder, open PDFs in place, download the rest. Nothing is uploaded; a folder the helper saved can be imported too. **Save to a folder** (Chrome, Edge) or **Download as ZIP** puts everything on your computer, by course and folder, so it can be opened in other programs and survives clearing the browser's data
- **Grades** — each course's gradebook, read by the browser helper and kept in this browser: what every item scored, and the points so far for the graded work. Scores that are new or different since you last looked are badged ("Newly graded", "Was 80 / 100") until you mark them seen. It says plainly that the total is not your course grade, since HuskyCT shows no weights or dropped scores. Nothing is uploaded
- **Dark mode** — follows the device, or pick light or dark from the top bar; the choice is kept in this browser and applied before the page is drawn
- **Announcement summaries** — pick a course and one press turns its announcements into key points (deadlines, exams, moved or cancelled classes) in your language, on any device. Written by Z.ai's free GLM model, with Google Gemini's free tier, then Groq, covering when GLM is busy; the page names each, and what each does with the text, before you press — and nothing is sent until you do. A **Model** menu beside the button lets you pin it to Z.ai, Gemini or Groq only instead of the automatic order; a chosen model is the only one your text is sent to, with no quiet fallback, and the choice is kept in this browser
- **Dates found by AI** — turned on from the to-do page, it reads the syllabus among your course files (a PDF or Word file named like one, and a separate schedule if there is one) once, and each new announcement once, and lists the exams, due dates, days off and things to do in them, each with the source's own words. You tick what to keep, change a date if it is wrong, and the rest is let go; nothing reaches the calendar before that. Dated ones become calendar events, so they are on the to-do list too; undated ones ("buy the textbook", an exam only placed in "Week 5") go in a **No date** group. A weekday that does not match the date — a syllabus copied from last year — and anything already in the calendar are pointed out. The same read sums each syllabus up — grading, exams, late work, attendance, AI rules — in your language, at the top of its course on the Materials page. Uses the same models and the same **Model** choice as the summaries
- **UConn's academic calendar on the calendar** — the Registrar's dates are laid over the month for everyone, no helper needed: breaks, the first and last day of classes, the add/drop, withdrawal and Pass/Fail deadlines, reading days and finals colour the whole day, and registration and the rest show quietly. Dates only for degree candidates and staff are left out. Read once a day on the server from registrar.uconn.edu, with a saved copy when the page cannot be read
- **To-do that ticks itself** — every deadline still to hand in, overdue first, by course. Work HuskyCT's gradebook says is handed in ("1 attempt submitted") or graded is marked done for you, matched on course and whole title, and badged *Submitted* or *Graded*; it errs towards leaving a task open, and pressing the tick reopens one that is wrong. Anything else you tick yourself, and the state is saved in your browser
- **Each course in its HuskyCT colour** — the helper reads each course's colour from HuskyCT's course list on every sync and sends it with the deadlines; course chips on the to-do list, the dashboard and the calendar, and the to-do filters, use it. A course whose colour could not be read keeps the one this app picks
- **Completion on the to-do list** — how much of the term's work is done, overall and per course
- **Term archives** — choose a term in Courses to browse, archive or restore it. The helper keeps reading the previous term for 21 days after each campus cutoff (January 1 and 22, June 1, August 1, Eastern time). Winter is separate. Archiving is manual, keeps the data on this device and leaves unclassified courses visible. The course-to-term map and archive choices travel in backups.
- **English / 简体中文** — one-click language toggle, remembered across visits
- **Local persistence** — syncing again preserves your completion state
- **Privacy by design** — no NetID, no password, no account. Everything the helper brings stays in this browser

## Getting your deadlines in

Press **Sync** at the top right of any page. It shows when the last sync was; its panel holds the background check, the full sync and what the last sync read, course by course. If the desktop extension is missing, the panel links to its installation. Sign in to HuskyCT yourself; the extension uses that existing session and starts background checks on new installations. **Settings** (or the toolbar popup) can turn checks off, switch the optional notifications and pick which kinds of change they cover; the first time notifications are turned on, the browser's permission is asked in the extension's own panel. There is no separate Helper page; old `/helper` links redirect home. No password is given to BetterHuskyCT.

**On a phone**, import an `.ics` file exported from To-do on your computer into your calendar and check its alerts. For offline tasks, announcements and grades, transfer a JSON backup from your computer and import it under Backup. Course files are excluded. Both options require a fresh export and import to update. Manual userscript sync is under advanced options.

## How well does the date finding work?

Each announcement has one review path. When AI date finding is on, queued and read announcements show their status and link to To-do for review. Local rules handle announcements outside the reading window and take over if AI is off, unavailable or fails. Adding or ignoring an item carries across both views. A changed date on a linked task needs your confirmation before anything moves.

The “Possible to-dos in this announcement” panel uses local rules. [`scripts/eval-announcements`](./scripts/eval-announcements/README.md) holds the method and the totals.

- **Data:** 88 real announcements from five courses (85 distinct texts), cut into 800 sentences. A language model labelled them twice with two differently worded instructions; the 17 sentences where the two passes differed were decided by hand, and the rules were tuned on half the announcements and scored on the other half, whose errors were never read.
- **Result, on the held-back half:** finding the right kind of event on the right day went from F1 54.8% to 69.0% (precision 44.4% to 66.7%, recall 71.4% to 71.4%) after fixing what the misses showed. The kind alone stayed about 70%.
- **How far to trust it:** that half has 28 events. A bootstrap over announcements puts the day-level F1 at 69.0% with a 95% interval of 54.5% to 79.2%, and the gain over the old rules at +14.2 points [+4.3, +26.0]: unlikely to be chance, but the level itself is wide. The labels are a model's, checked by one reader (an assistant), not by the student, and not independent human labels. The two labelling passes agreed on 97.9% of sentences, but most sentences hold no event; on the events themselves they agreed with precision 87% and recall 93%. The rules read English only. It shows the rules are better than they were, not that 69% of a student's tasks come out right.

## Architecture

A static Next.js app that keeps its data in the browser. The server has three small routes and holds none of your data:

- `/api/announcements/summarize` and `/api/plan/extract` pass text you ask to be summarised or read to an AI service, and cache the answer by a hash of what was sent;
- `/api/academic-calendar` reads UConn's public Registrar page about once a day.

### How a manual file sync works

1. You press **Sync**. The helper opens HuskyCT (or uses a tab already open) and reads, through HuskyCT's own data (no page is opened), your courses' deadlines, announcements, files and grades.
2. It sends them to this page with `postMessage`, and the page accepts them only from HuskyCT's own origins. Anything bigger than a message can carry (files) goes one at a time, each acknowledged.
3. The page merges what arrived with what it already has, by stable keys, so syncing again never doubles anything and keeps your ticks, corrections and notes.
4. Everything is stored in `localStorage` and IndexedDB, versioned and checked on the way back in.

For background checks, the extension runs the same API reader in an offscreen document, stores metadata and bounded change history in trusted extension storage, and leases each delivery to one app tab. The app acknowledges only after every source saves successfully; interrupted deliveries can be retried without duplicating history. Checks can bring one likely syllabus per course (up to 5 MB each) within a bounded delivery. The extension makes no AI requests. The app reads cached syllabi for date extraction only when you enable that feature.

## Privacy model

| Data | Where it lives |
|---|---|
| Parsed events | `localStorage`, in your browser only |
| Course announcements | `localStorage`, in your browser only — sent over by the browser helper alongside your deadlines |
| Background snapshots and pending changes | Trusted extension storage in your browser, separate from the site's data. Checks start enabled on new installations and can be turned off in the popup; existing saved off settings are preserved. Pending history is limited to 500 entries / 30 days; the latest metadata remains for the next delivery. Notifications start off and may display course names and titles when enabled |
| Course materials | IndexedDB, in your browser only — the app saves files received from the desktop extension or a manual HuskyCT sync |
| Announcement summaries | Only when you press **Summarize**: that course's announcements (title, text, posted line — none of your details, no feed link), with email addresses, phone numbers and links replaced, go through BetterHuskyCT's own endpoint to an AI service when no reusable summary is cached. First [Z.ai](https://z.ai), which runs GLM from Singapore and states in its API terms that content is not saved. Z.ai is the international brand of Zhipu AI, a Chinese company that the U.S. Commerce Department added to its Entity List in January 2025 ([Federal Register](https://federalregister.gov/d/2025-00704)). That listing concerns export licensing, not what you may use; it is stated here so you can decide whether you are comfortable with that provider. If Z.ai is busy or failing, [Google Gemini's free tier](https://ai.google.dev/gemini-api/terms), whose terms let Google use the content to improve its models and let reviewers read it; it is never used for readers in the EEA, Switzerland or the UK. If both are busy, [Groq](https://console.groq.com/docs/your-data), a U.S. company whose terms say it does not train on what is sent and keeps it only while investigating abuse; it is sent only requests of up to about 8,000 tokens. The endpoint logs no text. Summaries are cached for up to 6 hours in server memory and, if configured, shared across instances through Upstash Redis. The shared cache stores only a SHA-256 hash key, summary, provider and original generation time; it stores no original announcements, IP addresses, request details or credentials |
| Dates found by AI | Off until you turn it on. Then a syllabus's text is read in your browser and, with each new announcement, sent with email addresses, phone numbers and links replaced through BetterHuskyCT's own endpoint (`src/app/api/plan/extract`) to the same AI services as the summaries, under the same terms described above. The endpoint logs no text, and answers (dates and the syllabus summary) are cached like summaries, keyed by a hash of what was sent, for up to 120 days so a course's students share one read of its syllabus. The list and what you decided are kept in `localStorage`; events you add are kept like the ones you add on the calendar |
| UConn's academic calendar | Nothing of yours: the server reads the Registrar's public page about once a day and every visitor gets the same dates; the last copy is kept in `localStorage` for offline |
| Grades | `localStorage`, in your browser only — read from each course's gradebook on HuskyCT by the helper and handed to this page tab to tab; the app accepts them only from HuskyCT's own pages, and never sends them anywhere |
| Completed task IDs | `localStorage`, in your browser only |
| Language choice | `localStorage`, in your browser only |

No NetID, no password, no account, no analytics. Calendar data stays in your browser; the only optional server-side database is the summary cache described above. The **Clear saved data** button wipes the saved calendars and the completion state together.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript, with native type-stripping for tests |
| UI | React 19, Tailwind CSS 4, lucide-react |
| Validation | Zod |
| Tests | Node's built-in test runner (`node --test`) |
| Hosting | Vercel |

## Project structure

```text
src/
├─ app/
│  ├─ api/academic-calendar/route.ts             # GET  UConn's academic calendar, read from the Registrar about once a day
│  ├─ api/announcements/summarize/route.ts       # POST a course's announcements -> key points (hosted model, cached)
│  ├─ api/plan/extract/route.ts                  # POST a syllabus or announcements -> dates and to-dos as JSON
│  ├─ layout.tsx                                 # Metadata, theme setup, provider, persistent shell
│  ├─ manifest.ts                                # Web app manifest (installable PWA)
│  ├─ page.tsx                                   # /              Today: new changes, then what is due this week
│  ├─ tasks/page.tsx                             # /tasks         the to-do list
│  ├─ calendar/page.tsx                          # /calendar      the month
│  ├─ announcements/page.tsx                     # /announcements course announcements
│  ├─ materials/page.tsx                         # /materials     course files, videos and links
│  ├─ grades/page.tsx                            # /grades        gradebook rows and the points so far
│  ├─ privacy/page.tsx                            # /privacy       what the helper reads and never does
│  ├─ backup/page.tsx                            # /backup        save everything as one file, and load it back
│  ├─ about/page.tsx                             # /about         what the project promises and does not, and where to check
│  ├─ changes/page.tsx                           # /changes       recent changes across courses
│  ├─ settings/page.tsx                          # /settings      language, theme, reminders, sync
│  ├─ courses/page.tsx                           # /courses       every course
│  ├─ courses/[slug]/page.tsx                    # /courses/cse-2050  one course, its tab in ?tab=
│  ├─ globals.css, icon.tsx                      # Styles; the app icon
├─ components/
│  ├─ calendar-provider.tsx                      # App state in the root layout: feeds, announcements, applying a sync
│  ├─ use-course-book.ts                         # The courses the student named, and which task is whose
│  ├─ use-event-edits.ts                         # Hand corrections, own events, and moved-deadline notices
│  ├─ use-task-status.ts                         # What is done: ticks, HuskyCT's gradebook, reopened tasks
│  ├─ term-picker.tsx, use-terms.ts              # Browse saved terms and archive or restore them locally
│  ├─ use-reminders.ts                           # Share local deadline decisions with the extension
│  ├─ use-course-catalogue.ts                    # Fetches the course catalogue when a task needs it
│  ├─ app-shell.tsx                              # Sidebar, header with Sync and search, section tabs, footer
│  ├─ sub-nav.tsx                                # The current section's pages, as tabs at its top
│  ├─ use-theme.ts                               # The theme choice, kept in step with storage
│  ├─ settings-section.tsx                       # Settings: language, theme, extension checks and notifications, reminders, courses, data
│  ├─ app-footer.tsx                             # Version footer
│  ├─ nav-items.ts                               # The four sections and the pages in each
│  ├─ mobile-nav.tsx                             # The phone's bottom bar of the four sections
│  ├─ search-palette.tsx                         # Ctrl+K search over tasks, announcements, files and grades
│  ├─ today-section.tsx                          # Today: first-run steps, new changes, what is due
│  ├─ courses-section.tsx                        # /courses: one card per course, with what is new and next
│  ├─ course-page.tsx                            # One course's page: activity, work, announcements, files, grades
│  ├─ use-course-list.ts                         # Every course by code, gathered from all the data
│  ├─ course-outline-link.tsx                    # Link from a task or course to its HuskyCT content
│  ├─ helper-sync-button.tsx                     # The Sync button: opens HuskyCT and follows the helper's progress
│  ├─ privacy-section.tsx                         # The helper's privacy policy, which the stores link to
│  ├─ backup-section.tsx                         # Download a backup; load one, merged or replacing
│  ├─ changes-section.tsx, use-changes.ts         # Recent changes, unread counts and read decisions
│  ├─ about-section.tsx                          # The about page: the promise, what it does not promise, costs, where to check
│  ├─ helper-deliveries.tsx                      # Receives what the helper sends: materials and grades
│  ├─ background-deliveries.tsx                  # Validates and saves leased extension deliveries before acknowledging
│  ├─ background-sync-button.tsx               # Compact update check, installation fallback and session status
│  ├─ sync-status-view.tsx                       # Last-sync status and collapsible per-course reading details
│  ├─ phone-calendar.tsx                         # Calendar export and phone reminder guidance
│  ├─ sync-center.tsx                            # The header's Sync button and panel: the only place to sync
│  ├─ app-notice.tsx                             # What the last action said, at the top of every page
│  ├─ demo-note.tsx                              # The "Demo preview" line on a Courses page before the first sync
│  ├─ connect-section.tsx                        # Optional manual course labels and defaults
│  ├─ todo-section.tsx                           # The to-do list: open work by when, done work apart
│  ├─ task-card.tsx, task-actions.tsx            # Task details, notes, editing, hiding and the course link
│  ├─ course-picker.tsx                          # Course selection in the task editor
│  ├─ task-overview.tsx                          # Seven-day filter for open deadlines
│  ├─ exam-list.tsx                              # The exams still ahead, with the days left
│  ├─ quick-add.tsx                              # Add a to-do from the overview
│  ├─ undated-todo-list.tsx                      # To-dos with no date, as their own group
│  ├─ calendar-month-view.tsx                    # The month grid, editable in place
│  ├─ calendar-event-form.tsx                    # The form for adding or correcting one event
│  ├─ announcements-section.tsx                  # Course announcements, grouped, filterable, with the rules' to-dos
│  ├─ announcement-actions-panel.tsx             # Possible to-dos in one announcement, to confirm
│  ├─ announcement-changes-panel.tsx             # What changed in an announcement since it was first saved
│  ├─ announcement-summary.tsx                   # Per-course summary, with the model choice
│  ├─ materials-section.tsx                      # Course materials by course and folder; save to a folder or ZIP
│  ├─ materials-parts.tsx, use-materials-export.ts# Its chips, folders and link groups; saving files to a folder or a ZIP
│  ├─ syllabus-summary.tsx                       # A syllabus summed up, on the Materials page
│  ├─ grades-section.tsx                         # Grades by course
│  ├─ ai-plan-provider.tsx                       # State of the AI date finding: what is read, offered, decided
│  ├─ ai-plan-panel.tsx                          # The AI's finds, for the student to check before they reach the calendar
│  ├─ list-skeleton.tsx                          # Placeholders while saved data is read
│  ├─ service-worker-registrar.tsx               # Registers the offline service worker (production only)
│  ├─ use-academic-calendar.ts, use-announcement-state.ts, use-seen.ts# Hooks over the academic calendar, announcement state and what is new
└─ lib/
   ├─ calendar-types.ts                          # Shared types: a task, a group, deadline vs class
   ├─ calendar-task.ts                           # Whether a stored or synced value is shaped like a task
   ├─ calendar-view.ts                           # Grouping (Today / Tomorrow / This week) and formatting
   ├─ date-utils.ts, format-date.ts              # Local-date helpers; every day written yyyy/mm/dd
   ├─ clock.ts, use-in-browser.ts                # Keeps "now" moving; waits for the browser before showing times
   ├─ subscriptions.ts                           # The list of calendars: cached events, names, course filing
   ├─ event-overlay.ts, custom-events.ts, event-draft.ts # Hidden tasks, personal events and edits to individual fields
   ├─ completion-storage.ts                      # Versioned localStorage for completed task IDs
   ├─ courses.ts, course-catalogue.ts, course-colors.ts# Course list and overrides; UConn catalogue titles; each course's colour
   ├─ todo.ts, task-overview.ts, exams.ts, undated-todos.ts# The to-do list's sections; daily deadlines; exams ahead; to-dos with no date
   ├─ task-status.ts                             # Which deadlines the gradebook says are done, and why
   ├─ terms.ts                                   # Course IDs, term boundaries and archived views
   ├─ reminders.ts, quick-add.ts, search.ts, seen.ts# Deadline scheduling; the add form; search; what is new
   ├─ course-key.ts                              # A course's one name across sources, its address and tabs
   ├─ course-outline.ts                          # Match HuskyCT course IDs across sources without guessing a section
   ├─ export.ts                                  # CSV export
   ├─ download.ts                                # Hands the browser a file to save
   ├─ demo-content.ts                            # Example announcements, files and grades for the demo's courses
   ├─ sync-status.ts                             # What each sync read, course by course, and when each part was last read
   ├─ background-sync.ts                         # Bounded extension messages, snapshots and request/reply bridge
   ├─ ics.ts                                     # Open deadlines as an .ics file, with reminders, for a calendar app
   ├─ backup.ts, storage-batch.ts                # Backup and grouped storage writes with rollback on failure
   ├─ changes.ts, change-producers.ts, materials-changes.ts# Bounded change history, source comparisons and recoverable file-directory delivery
   ├─ announcements.ts                           # Course announcements: derived ids, caps, storage
   ├─ announcement-actions.ts, announcement-dates.ts, announcement-sentences.ts# The rules: sentences, the dates in them, the to-dos they suggest
   ├─ announcement-decisions.ts, announcement-versions.ts, announcement-todo.ts, announcement-text.ts, announcement-filters.ts# What the student decided; what each announcement said when saved; the add form; showing the text; filters
   ├─ announcement-plan.ts                       # Share announcement decisions between local rules and date suggestions
   ├─ announcement-summary.ts, summary-models.ts, summary-cache.ts, summary-choice.ts# Summaries: the page's side, the hosted models (fallback chain), the cache, the model choice
   ├─ ai-plan.ts, ai-plan-match.ts, ai-plan-request.ts, plan-models.ts # Finding dates with a model: state; held against the calendar; the request; the checked answer
   ├─ rate-limit.ts, request-body.ts             # Route rate limits and bounded request body reads
   ├─ materials.ts, materials-store.ts, materials-export.ts# Materials: the helper's messages, checked and merged; IndexedDB; out to a folder or a ZIP
   ├─ material-download.ts                       # Shared syllabus selection, bounded file transfers and validation
   ├─ syllabus.ts                                # Finding a course's syllabus among the files and reading its text
   ├─ grades.ts, grades-store.ts, grades-export.ts# Grades: the helper's messages, totals, merging; storage; export
   ├─ helper.ts, helper-bridge.ts, helper-sync.ts, tasks-sync.ts# Where to get the helper; its bridge; the Sync button's protocol; deadlines and announcements delivered tab to tab
   ├─ sync.ts, sync-merge.ts, sync-apply.ts      # The sync payload: check it, merge it with what is here
   ├─ moved-deadlines.ts                         # A deadline the teacher moved: ticks, notes and course choices follow it, and a notice says so
   ├─ academic-calendar.ts                       # UConn's academic calendar from the Registrar's page
   ├─ content-hash.ts, is-record.ts              # A short text fingerprint; "is this a plain object"
   ├─ theme.ts, i18n.ts, i18n-zh.ts              # Light, dark or the device's; the English strings and lookup; the Chinese, fetched only when chosen
public/
├─ sw.js                             # Offline app-shell service worker
├─ og.png, screenshots/              # Social preview and the README screenshots
└─ icons/                            # PWA icons (192 / 512 / maskable)
tools/
├─ huskyct-helper/                   # The userscript that reads HuskyCT in your own session
└─ extension/                        # The same helper as a Chrome / Edge extension (built into public/ before dev and build)
scripts/
├─ build-extension.mjs, build-course-map.mjs, publish-edge.ts
└─ eval-announcements/               # How well the date finding works: labelling, agreement, scoring
tests/                               # node:test suites
```

## Getting started

Requires **Node.js 22+** (the test script relies on native TypeScript type stripping).

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # helper messages, merging, grouping, rules, storage
npm run lint
npm run build
npm run course-map   # rebuild the UConn course catalogue (once a semester)
```

### Announcement summaries (optional)

Summaries use free models from up to three providers, tried in order. Set any of
the keys; with neither, the app works as before and simply shows no summary button.

| Variable | Provider | Model (override with) |
|---|---|---|
| `ZAI_API_KEY` | [Z.ai](https://z.ai) — tried first | `glm-4.7-flash` (`ZAI_MODEL`) |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) — when Z.ai is busy or failing | `gemini-3.5-flash-lite` (`GEMINI_MODEL`) |
| `GROQ_API_KEY` | [Groq](https://console.groq.com/keys) — when both are busy or failing; only requests of up to about 8,000 tokens | `openai/gpt-oss-120b` (`GROQ_MODEL`) |

1. Create the keys in each provider's console.
2. Add them in Vercel under **Settings → Environment Variables**, or locally in
   `.env.local` (git-ignored).
3. Redeploy (or restart `npm run dev`). The announcements page is prerendered, so
   keys are noticed at build time.

Keys are read only on the server, by `src/app/api/announcements/summarize`, and
never sent to the page. Cache hits reuse a summary without spending model quota.
By default, each server instance keeps up to 500 summaries in memory for 6 hours.
The optional shared cache below also works across instances and cold starts;
simultaneous cache misses can still generate more than one summary. Request
limits remain per instance, and Gemini's regional restrictions still apply.

The same keys turn on **Dates found by AI** (`src/app/api/plan/extract`), which reads a syllabus or a course's announcements and answers in JSON. It is rationed to four requests a minute per person; a syllabus is sent once per course.

### Shared summary cache (optional)

Create a Redis database in the [Upstash console](https://console.upstash.com),
then copy its HTTPS REST URL and a token with write access (not the read-only
token). See the [Upstash REST API guide](https://upstash.com/docs/redis/features/restapi).

| Variable | Value |
|---|---|
| `UPSTASH_REDIS_REST_URL` | The database's HTTPS REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Its REST token with read and write access |

Add both in Vercel under **Settings → Environment Variables**, or in the root
`.env.local`, then redeploy or restart the development server. These are
server-only secrets: do not prefix them with `NEXT_PUBLIC_` or commit them.
With either variable missing, caching stays local. Upstash failures and short
timeouts fall back to the local cache. Shared entries expire after 6 hours and
contain only the hash key, summary, provider and original generation time.

`npm run course-map` reads UConn's public class search — no login, no token — and
rewrites `src/lib/ucc-courses.json`, which is what lets a class meeting named
"Environmental Science" find its own course code. Course numbers and titles move
slowly, so running it once a semester is plenty. Pass a term to limit it:
`npm run course-map -- 1268`.

## Design decisions

- **Version every stored payload.** Each `localStorage` entry is a versioned, structurally validated object. Malformed data is dropped (and the user is told) instead of crashing the app.
- **Completion follows stable source identities.** A deadline with one source UID keeps its tick, note and course choice when it moves. Legacy records without a stable source identity are kept separately rather than guessed to be the same task.
- **A rolling 7 days, not a calendar week.** The question the app answers is "what's due next", not "what is on this week's grid".
- **No i18n library.** The string set is bounded and small; two dictionaries plus a lookup function were enough.
- **Background checks use the browser.** Deadline reminders start off. A local alarm follows the next deadline while the browser runs. It skips completed, hidden, archived and overdue work. Reopening the browser catches reminders for tasks still due. The extension's optional six-hour checks can notify about course changes. They use the existing HuskyCT session, pause on 401, and need no push server or stored account credentials.
- **Offline means the app shell, not the data.** The service worker serves navigations network-first (so a new deploy lands immediately) and hashed assets cache-first. The tasks themselves already live in `localStorage`.

## Testing

`npm test` runs the `node:test` suite using Node's native TypeScript type stripping — no bundler or test framework needed. Coverage includes the helper's messages and how they are checked, merging, grouping, the announcement rules, and the versioned storage modules.

## Background

BetterHuskyCT started as a personal tool. Deadlines were spread across HuskyCT, syllabi, and email, and the existing options either asked for a NetID or wanted more access than a simple "what's due next" view needs. This project is a narrow attempt to fix that: your own HuskyCT session in, one clear list out, and the data kept on your own device. Optional announcement summaries follow the privacy model above.

## Roadmap

- [x] CI: run `test` / `lint` / `build` on every pull request
- [x] To-do completion rate, overall and per course (replaces the Insights view)
- [x] Installable PWA with an offline app shell
- [x] Desktop extension reminders with the website closed
- [x] Export tasks to CSV
- [x] Course inbox with unread change history
- [x] Optional extension background checks and course-change notifications

## Author

Built by [Yinuo (NoGod3524)](https://github.com/NoGod3524), a UConn student.

## Disclaimer

BetterHuskyCT is an independent student project. It is **not affiliated with, endorsed by, or supported by** the University of Connecticut, HuskyCT, or Blackboard Inc. "HuskyCT", "Blackboard" and "UConn" are named only to describe what the app reads.

The helper reads HuskyCT through your own signed-in session and never sees or sends your password. The app stores no calendar or account data in a server-side database. An optional Upstash database holds summary cache entries for up to 6 hours.

## Author and license

BetterHuskyCT and HuskyCT Helper are made by **Yinuo** ([@NoGod3524](https://github.com/NoGod3524)). The source is open under the [MIT](./LICENSE) licence, © 2026 Yinuo: use it, change it, share it, and keep that notice with it.

If this helped you or you build on it, a star or a link back to [the repository](https://github.com/NoGod3524/betterhuskyct) is how people find it.
