# BetterHuskyCT architecture and course audit

## Baseline

Work began at `9c94275114bb307bcfae0afa4b6db4154d122a5b` on `codex/arch-course-audit-20261210`, with a clean worktree. The checked-in lockfile installed 371 packages with Node 24.19.0 and npm 11.17.0. The runner was Windows in `America/New_York`.

| Check | Command | Result |
| --- | --- | --- |
| Clean-checkout typecheck | `node node_modules/typescript/bin/tsc --noEmit` | Exit 2, one TS2304 diagnostic for `LayoutProps` in `src/app/layout.tsx`. The first run took 31.607 s. |
| Typecheck after Next generated route types | Same command | Exit 0, zero diagnostics. |
| Lint | `npm run lint` | Exit 0, zero warnings or errors, 73.832 s. |
| Full test suite | `npm test` | Exit 0, 469 passed across 41 test files, 0 failed, skipped or cancelled. Node reported 51,327.3136 ms. |
| Production build | `npm run build` | Exit 0, 12 static route entries and two dynamic API routes. Next reported 26.1 s compilation and 25.7 s typechecking. Wall time was 98.930 s. |
| Loaded-source coverage | `node --experimental-strip-types --import ./tests/support/register-tsx.mjs --test --experimental-test-coverage "--test-coverage-include=src/**" tests/*.test.ts` | 88.30% lines, 86.43% branches, 89.31% functions. Node reports files exercised by the suite. TSX goes through the test loader. |

The install warned about ESLint 9 support and an npm install-script approval for `unrs-resolver`; the four checks ran with the locked dependencies. Timings were collected on this worktree with checks running concurrently.

## Source map and findings

| Area reviewed | Current path and findings |
| --- | --- |
| App Router and presentation | Route modules mostly delegate to section components. The layout mounts the persistent provider and the app shell. One navigation registry powers desktop and mobile. Theme bootstrap uses a constant script, and theme choices use browser storage. The mobile sheet can reopen on a return to its original route. Route segments have no recovery view. |
| Calendar import and storage | `calendar/import` accepts a URL or ICS text, `safe-fetch` resolves and pins outbound addresses, and `parse-calendar` expands recurrences and derives task kinds. `import-client` trusts successful JSON. A malformed response can replace the last good cache. A late refresh can overwrite a more recent update, report success after deletion, or apply imported ticks while demo data is selected. Legacy migration removes the original before persisting the replacement. |
| Calendar state and planning | `calendar-provider` coordinates import, refresh, sync, announcements, course overrides, notifications, persisted settings and derived views. `calendar-view`, `plan`, `insights`, `reminders`, `clock`, `effort`, `date-utils` and `completion-storage` already contain reusable domain logic. The rather broad context and repeated feed lookups affect every route. Only new file/link import sets the loading flag. |
| Course identity and visibility | `courses` stores local labels and task overrides. `course-catalogue` lazily resolves class titles with an offline fallback. Grades and materials use separate IDs, filters and stores. Assignments, graded work and syllabi require separate searches. Materials merge solely by code when available, which can hide sections or old-term courses. A single snapshot term cannot describe courses carried over from previous reads. |
| Helper collection and transfer | The userscript reads authenticated Blackboard pages using DOM selectors and sends grades and materials directly to their routes. Deadlines and announcements use versioned fragment sync. Helper parsing, pagination, partial collection, bounded document caching, export formatting, protocol checks and origin allowlists already have unit coverage. Markup changes and localized Blackboard labels can degrade collection. Compatible readers need to tolerate missing optional fields and retain the last good data when an envelope is invalid. |
| Grade and material persistence | Grade merges read then write asynchronously, and marking changes seen writes a rendered snapshot back. Simultaneous operations can lose work. Restore limits can reject an accumulated grade archive. Materials acknowledge IDB request success before transaction completion, and the view loads every saved Blob for its list. Raw material preview needs an explicit passive-type boundary. |
| Sync, export and offline | Fragment decoding caps bytes and excludes private feed URLs. Sync plans reuse local IDs and apply a deliberate confirmation step. An async decode can leave the wrong offer after a fragment change. CSV quoting preserves presentation but does not neutralize formula-like text. The service worker excludes the API and caches by route, but writes may outlive the fetch event and activation purges unrelated Cache Storage entries. |
| Summaries and API reliability | Announcement summaries are opt-in and keys are server-side. Contact redaction and regional provider rules are in the model layer. Both POST handlers buffer the request before applying size caps. Sequential summary cache hits work, but concurrent misses can spend provider quota twice, and the view cache keys on announcement IDs without content. |
| Security and deployment | React text rendering, fixed helper-origin checks, HTTPS URL checks, DNS pinning, response caps, `no-store`, referrer policy and fragment bounds are sound starting controls. Review document preview, cross-site POST handling, raw calendar error logging and spreadsheet export at their sinks. Proxy header trust and warm-instance quotas need host-specific verification. CI checks tests in two time zones, lint and production build. The catalogue generator and live helper smoke harness are maintenance tools. |
| Tests and assets | The baseline combines pure-domain tests, happy-dom components, VM-based service worker/helper tests and a mocked summary route. Calendar import lacks route-level coverage. `calendar-provider`, `materials-section`, `materials-store` and trusted success paths in safe fetch are weaker. Static screenshots, icons, manifest, bilingual dictionaries and theme tokens present compatibility constraints. |

## Priority and implementation order

| Order | Impact | Risk | Effort | Work and acceptance |
| --- | --- | --- | --- | --- |
| 1 | High | High | Medium | Validate calendar JSON, bound request intake centrally, and report safe errors. Route contracts must preserve JSON/status compatibility and privacy. Add mocked route, malformed-response and stale-cache tests. |
| 2 | High | High | Medium | Give calendar refresh one owner and one cache update rule. Handle removed feeds, concurrent refreshes, demo completion state and obsolete fragment offers. Verify cache persistence and the clean typecheck. |
| 3 | High | High | Medium | Make grade mutations ordered, preserve dated readings and term provenance, and retain valid material entries at their trust boundary. Restrict inline file preview, guard storage failures and keep IndexedDB operations bounded. Exercise replay, partial inputs, failed writes and archive recovery. |
| 4 | High | Medium | Medium | Add a course workspace with deterministic source linking, term groups, pins, search, assignment deadlines, grade summaries and syllabus/material shortcuts. Preserve the existing routes and labels. Verify desktop/mobile navigation, theme and both languages. |
| 5 | Medium | Medium | Medium | Scope offline cache ownership and writes to worker lifetime. Deduplicate summary requests within their provider eligibility policy and invalidate stale content. Add regression tests and audit coverage again. |
| Follow-up | Medium | Medium | High | Real browser/Blackboard contract verification, multi-tab transactional coordination, trusted proxy configuration, broader outbound address policy and recurrence resource profiling. |

## Architecture choices

| Decision | Options and trade-offs | Direction |
| --- | --- | --- |
| Provider boundaries | A global reducer would centralize writes but still couple routes to the same state. Several context providers might reduce re-renders but require a migration for all consumers. Extracting the I/O workflow and pure selectors keeps the existing provider API and makes races testable. | Keep the provider mounted in the layout. Extract refresh coordination and reuse the pure calendar, plan and completion modules. Measure rerenders before splitting context further. |
| Errors and cache | A data-fetching library would standardize remote queries but still need custom local storage, message transfer and sharing rules. Separate ad hoc catch paths are cheap to write and easy to make inconsistent. Shared boundary checks plus source-specific policies fit the storage model. | Validate incoming `unknown`. Coalesce identical work, preserve last successful data on failure, and surface distinct retry states. Keep authenticated helper data client-side. |
| Course model | Making Blackboard ID the only primary key would discard unlabelled ICS and folder-only data. Joining every source by code would collapse sections and reused codes. A derived index can prefer authoritative IDs, match codes only when unambiguous and leave uncertain associations visible. | Build the index without rewriting legacy IDs. Persist pin and term settings separately. Keep existing grades, materials, tasks and calendar pages. |
| Term assignment | Inferring a semester from deadline dates is convenient but unreliable for multi-term feeds and breaks. Relying entirely on helper metadata leaves many calendar courses ungrouped. | Preserve reported per-course term provenance. Offer a local term label and an unspecified group. |
| Test strategy | A new browser stack would improve rendering fidelity but grow install and CI costs. The Node runner already covers DOM events, contracts, storage fakes and VM scripts. | Extend the existing harness for reproducible coverage with synthetic fixtures. Keep real-browser production smoke checks separate from Node coverage. |

Each increment will run standalone TypeScript, ESLint, the complete Node suite and the production build before its local commit. Final verification also repeats the time-zone run and records the before/after metrics in `FINAL_REPORT.md`.

The dependency audit of the original lockfile reported 15 affected package entries, including two critical entries. The published fixes warranted a separate priority-one dependency increment. The final report records the lockfile changes and the verification with those versions installed.
