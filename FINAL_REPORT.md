# BetterHuskyCT final audit report

Completed on `codex/arch-course-audit-20261210` from `9c94275114bb307bcfae0afa4b6db4154d122a5b`. The audit, engineering plan, code, and results are in local commits. [Audit plan](./AUDIT_PLAN.md)

## Architecture before and after

| Area | Before | Delivered |
| --- | --- | --- |
| Calendar import and refresh | The browser trusted the success body, and automatic and manual refresh each implemented their own write path. A late response could overwrite a newer sync or affect demo completion. | A shared calendar decoder validates the full response. One refresh coordinator coalesces matching requests and commits only against the feed it originally read. Failed refreshes preserve tasks, and stale remembered feeds retry when connectivity returns. [Import client](./src/lib/import-client.ts) · [Refresh coordinator](./src/lib/calendar-refresh.ts) |
| Persistent state and routes | The root provider coupled form events, I/O and displayed completion. A denied storage operation could interrupt startup. Legacy migrations removed the old value before saving its replacement. | The layout retains the provider across routes. Imported and demo completion each have their own state. Calendar changes remain usable in the tab if storage fails. Migrations save the replacement before deleting the old value. Route and layout recovery views offer retry. [Calendar provider](./src/components/calendar-provider.tsx) · [Route recovery](./src/app/error.tsx) |
| Course organization | Local calendar labels, gradebooks and material archives were separate. A repeated course code could replace another term's material index. | `/courses` derives one view from saved sources. Exact HuskyCT IDs take precedence. Code and term joins require an unambiguous match, and ambiguous calendar assignments stay visible separately. Search, pins, term groups and custom term labels work in both UI languages. [Course model](./src/lib/course-workspace.ts) · [Courses view](./src/components/courses-section.tsx) |
| Deadlines and grades | Tasks and gradebooks showed their own data. A stale grade delivery or acknowledging an outdated view could replace more recent work. | Course cards show upcoming, overdue and completed assignment counts, plus dated deadlines, graded points and grade changes. Grade mutations are ordered. Older readings preserve newer scores, and marking changes seen only acknowledges the changes displayed. [Task attribution](./src/lib/courses.ts) · [Grades](./src/lib/grades.ts) |
| Materials and helper ingress | A grade walk could treat a malformed row as a complete read. Material success could be acknowledged before its IndexedDB transaction committed, and the view retained a map of Blobs. | Incomplete grade walks preserve the previous gradebook. Materials wait for transaction completion, keep per-sender delivery state, and revoke pending deliveries on clear. Lists use file metadata, and file actions retrieve one Blob. Syllabus links focus the matching course's syllabus panel. [Helper](./tools/huskyct-helper/huskyct-helper.user.js) · [Material store](./src/lib/materials-store.ts) · [Materials view](./src/components/materials-section.tsx) |
| API and summary caching | Routes loaded an entire body before size checks. Concurrent cache misses could repeat a provider call. The page summary cache used announcement IDs alone. | Both routes enforce byte limits while reading and reject requests marked cross-site by Fetch Metadata. Equivalent summary requests share one provider call within their eligibility policy. The server considers model configuration and expiry, and the view invalidates on changed content. [Request reader](./src/lib/request-body.ts) · [Summary route](./src/app/api/announcements/summarize/route.ts) |
| Offline, theme and navigation | The worker could end before writes completed and treated other origin caches as its own. The mobile menu could reopen when returning to a route. | Cache writes run within the fetch lifecycle, cache ownership is scoped, and a cached route can cover a temporary service failure. Mobile navigation reaches Courses and closes across route changes. Theme choices apply to the document on storage updates and can last for the session if storage is blocked. [Service worker](./public/sw.js) · [Navigation](./src/components/mobile-nav.tsx) · [App shell](./src/components/app-shell.tsx) |

The route inventory, locale and theme bootstrap, calendar grouping, date and recurrence handling, planning, workload insights, notifications, completion and sync merge rules, helper exports and the catalogue generator were traced during the audit. The plan records coverage and remaining debt in each area. [Source map](./AUDIT_PLAN.md#source-map-and-findings)

## Compatibility and security

- Existing routes and calendar, course, completion, snapshot and sync IDs remain usable. The grades and materials protocols keep version 1. Per-course provenance is additive, and legacy archives can use their saved snapshot term. Pins and custom term labels use `huskypilot.courseWorkspace.v1` in the current browser. [Course preferences](./src/lib/course-workspace.ts) · [Grade decoder](./src/lib/grades.ts) · [Material decoder](./src/lib/materials.ts)
- React renders imported names, scores and summary text as text. The inline theme bootstrap is constant. PDF, PNG, JPEG and plain text have explicit inline MIME types. Other material formats remain downloadable. CSV export prefixes formula-like values so spreadsheets can treat them as text. [Theme bootstrap](./src/lib/theme.ts) · [Material types](./src/lib/materials.ts) · [CSV export](./src/lib/export.ts)
- Calendar feed URLs are retained only for remembered subscriptions. Turning off **Remember new links** before an import completes leaves that URL out of storage. Feed URLs stay out of sync fragments. API responses use `no-store`, and import diagnostics omit private URLs and payloads. The existing HTTPS, DNS pinning, redirect and timeout controls remain in the fetch path. [Calendar API](./src/app/api/calendar/import/route.ts) · [Safe fetch](./src/lib/safe-fetch.ts) · [Sync](./src/lib/sync.ts)
- The original lockfile reported 15 affected package entries in `npm audit`. These included two critical, six high and seven moderate entries. The revised lockfile uses Next.js and `eslint-config-next` 16.5.1, Zod 4.6.7 and Happy DOM 21.0.4, with compatible patched transitive packages. A fresh install and a repeat audit reported zero entries. [Lockfile](./package-lock.json) · [Zod release notes](https://github.com/colinhacks/zod/releases/tag/v4.6.6)

## Local commit and verification matrix

Every row passed standalone `tsc --noEmit`, ESLint, `npm test` and `npm run build` before commit. Counts show passing tests with zero failed, skipped or cancelled. The original clean-checkout typecheck had one error involving Next's generated `LayoutProps`, while the check after generation passed. The import-contract and dependency increments also verified typechecking with the generated Next files absent.

| Commit | Scope | TypeScript | Lint | Tests | Build |
| --- | --- | --- | --- | ---: | --- |
| `0043bea` | Baseline audit, prioritized plan and design alternatives | Pass after generation | Pass | 469 | Pass |
| `d4f0846` | Calendar and summary contracts, bounded request bodies, safe CSV, summary cache policy, independent layout types | Pass | Pass | 482 | Pass |
| `191b8b8` | Calendar refresh, browser storage recovery, completion isolation, legacy migration and theme state | Pass | Pass | 494 | Pass |
| `6219d9c` | Ordered grade mutations, date and term provenance, unread changes and incomplete helper reads | Pass | Pass | 503 | Pass |
| `1f785b3` | Distinct material archives, durable acknowledgements, metadata reads, passive previews and folder import | Pass | Pass | 514 | Pass |
| `3eefae0` | Courses route, term groups, search, pins, summaries, exact grade links and syllabus navigation | Pass | Pass | 533 | Pass |
| `53b2c67` | Offline caching, navigation, route and layout recovery, README updates | Pass | Pass | 542 | Pass |
| `1639860` | Registry security fixes and clean lockfile install | Pass | Pass | 542 | Pass |
| `d914a79` | Independent materials deliveries and cancellation on clear | Pass | Pass | 544 | Pass |
| This report | Final audit, evidence and follow-up roadmap | Pass | Pass | 544 | Pass |

## Before and after measurements

| Measure | Baseline | Final code |
| --- | ---: | ---: |
| Node test files | 41 | 47 |
| Passing tests | 469 | 544 |
| Failed, skipped or cancelled tests | 0 | 0 |
| Loaded-source line coverage | 88.30% | 90.87% |
| Loaded-source branch coverage | 86.43% | 87.52% |
| Loaded-source function coverage | 89.31% | 90.36% |
| Calendar provider line coverage | 59.77% | 71.22% |
| Calendar import route line coverage | Outside baseline report | 87.50% |
| Materials store line coverage | 26.67% | 70.00% |
| Calendar refresh coordinator line coverage | New module | 100.00% |
| Course workspace model line coverage | New module | 98.38% |
| Courses section line coverage | New module | 91.89% |
| Static build route entries | 12 | 13 |
| Dynamic API routes | 2 | 2 |
| Registry package entries with advisories | 15 | 0 |

The suite gained 75 tests. The final default-time-zone run took 39,900.4144 ms according to Node. All 544 passed again in `Pacific/Auckland`. The matching coverage command is below. Node reports loaded files and the test loader transforms TSX. The public worker and userscript have VM and DOM tests outside this `src/**` coverage figure.

```sh
node --experimental-strip-types --import ./tests/support/register-tsx.mjs --test --experimental-test-coverage "--test-coverage-include=src/**" tests/*.test.ts
```

The final code build used Next.js 16.5.1 and reported 3.2 s to compile and 17.5 s for Next's typechecking phase. The original build timing, clean-checkout diagnostic and test runtime are recorded with the baseline commands. Build timings reflect different cache states and dependency versions. [Baseline measurements](./AUDIT_PLAN.md#baseline)

### Local production browser verification

Eight checks passed in Edge 158.0.4370.61 against a loopback production server with synthetic calendar, grade and IndexedDB records. The checks covered source joins, the live theme toggle and storage event, pin persistence after reload, syllabus focus, mobile navigation and width at 390 px, gradebook selection, the production ICS response and offline reload with saved data. The run recorded zero uncaught page exceptions.

## Remaining risks and follow-up

| Priority | Remaining risk | Verification or engineering follow-up |
| --- | --- | --- |
| High | Blackboard markup and eligibility rules can change. The helper integration was exercised with synthetic pages and local production data. | Run the existing helper against user-authorized courses on Blackboard and capture sanitized fixtures for an empty gradebook, a multi-page gradebook, a linked syllabus and a partial material walk. |
| Medium | Write ordering covers a mounted recipient. Separate app tabs can still make concurrent writes, and localStorage sync touches multiple keys. | Use two independent browser tabs to exercise ordering, then evaluate Web Locks for grade writes and a versioned journal for multi-key calendar sync. |
| Medium | Term provenance before this change may exist only at the snapshot level. Code-only deadlines can be ambiguous, and the ICS parser still has its existing one-day lookback and event cap. | Keep manual term correction available, carry an authoritative course ID when a future helper or feed provides it, and define history retention separately from the next-deadline import window. |
| Medium | Offline recovery depends on the browser keeping visited page assets and local data. A cold device or an unvisited route has limited content. | Add CI browser smoke tests for a cold startup, a visited route after a version change, and repeat navigation offline. Include WebKit and a browser with storage restrictions. |
| Medium | Provider limits and caches are per process, and proxy headers depend on hosting configuration. The DNS and outbound network policy needs environment-specific review. | Verify header trust and egress controls on the intended host, then measure shared quota pressure before adopting a distributed limiter or cache. |
| Medium | The root context still feeds multiple routes and the course view derives grades and deadlines on clock changes. | Profile production builds with large synthetic term archives. Split subscriptions or memoize stable course inputs if traces show meaningful rendering cost. |
| Low | The install reports ESLint 9 as out of support even though the checked lockfile has no current registry findings. | Qualify a future ESLint major upgrade against Next's config and the two-time-zone suite. |

The first local commit reported permission denials from Git's automatic maintenance when it attempted to prune linked-worktree metadata. Subsequent commits disabled that maintenance per invocation. The final worktree listing shows the two other checkouts at their original heads, `904b11a` and `76a435b`. Verification logs and browser fixtures are under the ignored `build/audit-verification/` directory.
