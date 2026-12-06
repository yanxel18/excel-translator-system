# Version 10 work tracker

Created: 2026-12-05. Status: In progress.
Plan: [plan-v10.md](plan-v10.md).
Prior work and unfinished requirements remain documented in [todo-v9.md](todo-v9.md).

## Latest request: multilingual access levels and native development

- [x] Localize the full Access levels page for English, Japanese, and Chinese:
  role/table headings, capability descriptions, sharing controls, checkbox
  accessible names, loading, save result, and known load/save/conflict errors.
  Keep persisted capability keys and unsaved edits unchanged.
- [x] Run PostgreSQL, Nest API watch mode, Vite, and ibisOffice natively with
  the root `npm run dev` command. This supersedes Docker development startup.
  The PostgreSQL 16.16 archive was publisher-checksum verified. A protected
  custom-format backup was restored to a separate native cluster; all 21 public
  tables matched both row counts and UTC-normalized row-content fingerprints
  before stopping only the project's PostgreSQL and preview containers.
  Their volumes remain intact. Existing workbook files were not moved/deleted.
- [x] Preserve real development subpaths for the app, API, preview and docs:
  `/excel-convert/`, `/api/`, `/preview/`, `/excel-convert-docs/`.
  Vite rewrites the API prefix to backend `/excel-convert`; docs return to
  the same-origin app path. No Traefik example or deployment is requested.
- [x] Verify Docusaurus English/Japanese builds and typecheck; publish measured
  API/browser/coverage results without claiming full-suite completion.
- [ ] Finish all remaining v8/v9/v10 acceptance checks; only then review,
  commit, push, open a PR, and merge after required checks pass.

SMTP delivery and forgot-password notification are user-confirmed working.
Do not repeat live sends without need; automated eligibility/error checks
remain part of verification. Traefik deployment is explicitly deferred, not a
completion blocker for the local subpath setup. The user confirmed that the
translated workbook opens without a repair prompt and shape text wraps and
remains visible.

Latest regression evidence (2026-12-05):

- API: 263 passed, 0 failed, 7 optional-environment skips. A previous
  application-only loaded compiled JavaScript coverage measurement was 90.25%
  lines / 76.27% branches / 89.17% functions. A prior 57.39% aggregate incorrectly included dependency
  `dist` directories; do not use it as application coverage. Neither measurement
  accounts for unloaded source modules or frontend coverage.
- All eight Access policy browser cases and two title checks passed (10/10):
  language switching with unsaved edits, Japanese/Chinese save conflicts,
  pending-save controls, capability affordances/defaults, and browser title
  privacy/localization. Removing the pending-save control reproduced a test
  failure; restoring it returned the suite to green. Preview server: 1/1.
  The garbled title separator was corrected.
- The credential-free browser suite passed 266/266 after fixture corrections.
  Real-login and separately deployed-stack cases were excluded, so full browser
  acceptance remains open.
- Duplicate native startup now exits with an explicit error without stopping
  the existing four listeners. Database shutdown checks its process identity.
- Live administrator Access levels rendered Japanese and Chinese headings,
  descriptions, all 27 checkboxes, and save controls; no live policy was saved.
- English and Japanese docs return links were verified in the same tab,
  including browser Back to docs and Forward to the app, with no doubled prefix.
  Their rendered accessible names now omit the incorrect "opens in new tab"
  announcement; assistive-technology testing remains open.
  API/web production builds and both documentation builds/typecheck passed.
- Direct Excel inspection found an already-repaired older workbook. Further
  inspection was interrupted by active user input and its window became
  unavailable. No repair prompt was accepted and no workbook was overwritten.

## Priority 1: Correct translated workbook output

- [x] Reproduce the Excel repair dialog from the supplied H-H1136E example.
  Capture the exact repair log and isolate the `sharedStrings.xml` and each
  DrawingML part Excel repairs. The latest screenshot reports repaired shared-
  string properties plus drawing2.xml, drawing4.xml, drawing5.xml, drawing6.xml,
  and drawing7.xml.
- [x] Add source and generated workbook fixtures that cover Japanese shared
  strings, text in multiple drawing shapes, and representative formatting.
- [x] Trace translation assembly from source extraction through OOXML writing;
  fix the invalid or inconsistent package records without dropping workbook
  content, shape text, relationships, or formatting.
- [x] Verify generated workbooks with ZIP/XML/package checks and an Excel
  open-and-save compatibility check; confirm there is no repair warning.
- [x] Check why shape auto-fit is not visible on first open even when text
  overflow is enabled, but appears only after the user toggles the overflow
  setting. Verify actual shape dimensions and visible text in Excel on initial
  open, save, close, and reopen.
- [x] Add regression tests for the reproduced workbook and each repaired part.

## Priority 2: Refresh formula references after translation

- [x] Reproduce a formula cell such as `=M3` that shows a stale referenced
  value until a user double-clicks the formula cell and presses Enter.
- [x] Identify formula types and cached-value behavior supported by the current
  workbook pipeline; preserve formulas and request automatic full calculation
  on workbook open.
- [x] Fix the stale cached result so users do not need to edit and confirm each
  formula cell. Determine whether supported references can be recalculated
  during translation assembly; otherwise ensure Excel recalculates them on
  first open and the displayed value is current immediately.
- [x] Confirm translated workbooks show current formula results when first
  opened, with no cell-by-cell manual refresh, and do not corrupt unsupported
  formulas or external links.
- [x] Add tests for direct references, dependent formula chains, translated
  text sources, formulas on unselected sheets, and unsupported formula cases.

## Priority 3: Auto-fit text in translated shapes

- [x] User confirmed the translated workbook opens without a repair prompt
  and long shape text wraps and remains visible (2026-12-05).
- [x] Shorten translated browser download names in both Workspace and History:
  `{workbook}-translated.xlsx` in English/Chinese UI and
  `{workbook}-翻訳済み.xlsx` in Japanese UI. Omit timestamps and job IDs from
  translated browser names only; preserve original downloads and internal
  artifact metadata. This supersedes the earlier timestamped translated
  browser download requirement.
  Verification: filename unit tests and isolated-browser checks pass 4/4,
  including both download entry points, UI-language switching, Unicode
  safety and unchanged original filenames. Web typecheck/build and bilingual
  documentation build pass. Run `npm --prefix project/apps/web run test:downloads`
  with the native web server running.

- [x] Update every supported DrawingML shape text body to enable Excel's
  “Resize shape to fit text” behavior and permit text overflow, matching the
  supplied Text Options screenshot.
- [x] Also enable “Wrap text in shape” (`wrap="square"`) on every shape text
  body so all three Text Box options are on; previously unwrapped shapes are
  re-sized for wrapped text. Excel COM check: 86/86 text shapes report wrap,
  resize-to-fit, and overflow enabled; workbook opens without repair.
- [x] Preserve existing text direction, margins, alignment, font
  runs, and shape geometry unless auto-fit changes the geometry as intended.
- [x] Cover ordinary shapes, grouped shapes, and shared drawings; verify both
  translated and untouched shape text remain readable and package-valid.
- [x] Document the shape text formatting behavior in English and Japanese
  module documentation and technical file-handling references.

## Priority 4: Make Docusaurus reachable from the application

- [x] Configure Docusaurus `baseUrl` and local Vite development proxy for
  `/excel-convert-docs/`; preserve the old prefix as a compatibility rewrite.
- [x] Add a localized Documentation item to the application left menu.
- [x] Add a Docusaurus navbar link back to `/excel-convert/` and use the Excel
  Translator converter SVG mark as the docs favicon.
- [x] Set `/excel-convert-docs/` as the Docusaurus base path, rewrite the old
  `/excel-converter-docs/` prefix in the local Vite proxy.
- Deferred by user: Traefik deployment is not part of this native development
  update. No placeholder deployment example is retained.
- [x] Verify English and Japanese guide deep links and return-to-app links
  through the local proxy; verify browser back/forward behavior before closing.

## Priority 5: Administrator-editable access levels

- [x] Complete the permission catalog and precise default allow/deny matrix for
  administrator, moderator, and general user, including per-Base vocabulary
  sharing behavior.
- [x] Add administrator-facing checkboxes for each permission in each of the
  three access-level columns; show descriptions, scope, and safe defaults.
- [x] Make each of the administrator, moderator, and general-user permission
  checkboxes editable and persist the selected access matrix.
- [x] Persist policy changes with migrations, audit records, validation,
  concurrency-safe updates, and protection against removing the last usable
  administrator.
- [ ] Enforce each permission in API guards/services and apply the same policy
  in frontend navigation and action affordances.
- [ ] Verify allowed and denied cases for every protected route and user
  interface action, including cross-Base vocabulary access and administrator-
  owned vocabulary visibility.

Implementation evidence (2026-12-05): Added a versioned `AccessPolicy` row with
legacy-equivalent Administrator, Moderator, and General defaults and
administrator-configurable cross-Base vocabulary sharing. The API uses strict
matrix validation, optimistic version checks, redacted administrative audit
records, fail-closed missing capabilities, and a guard that preserves the
Administrator recovery capabilities. A legacy fallback previously restored
role defaults when the policy table was missing and could re-enable disabled
capabilities or cross-Base sharing. That fallback has been removed; missing
tables and rows fail closed. Unit, HTTP and disposable PostgreSQL tests verify
denial and restoration of a restrictive policy. Effective permissions are
returned by the profile API and drive the shell, settings, workspace, history,
vocabulary, profile, and notification controls. REST and GraphQL operations
retain resource-owner checks. Focused API policy/GraphQL/vocabulary tests
passed 12/12; the access-policy UI E2E tests passed 3/3; API build, web TypeScript
check, and web build passed. Exhaustive route-by-route real-database and UI
action coverage, including a persistence check across an API restart, remains
open. A disposable PostgreSQL and authenticated HTTP test now covers
moderator/general/administrator vocabulary visibility, legacy null roles and
configured legacy administrators, cross-Base sharing, unassigned users, edit
boundaries, translation settings, policy persistence and Base reassignment
after restart. Further PostgreSQL/HTTP checks reproduce and verify protection
against demoting the last legacy administrator, count another eligible legacy
administrator, and preserve explicit-role precedence. Access descriptions
now distinguish configurable user/settings permissions from administrator-only
policy editing in English, Japanese, and Chinese.

Local verification note (2026-12-05): The root agent applied the policy migration
and restarted the native API. CUA confirmed the app shell, history, and settings
were available after restart; the database showed one `user` account as
ADMINISTRATOR and a separate account as GENERAL. The 3/3 access-policy UI E2E
suite exercises the GENERAL default with a mocked profile payload, so a live
GENERAL-user browser walkthrough remains part of the open route/action audit.

## Priority 6: Fix visible System Settings and user editor regressions

- [x] Put the Vocabulary page content in the same card/container treatment as
  the other System Settings modules, with consistent margins and responsive
  width. The System Settings browser check verifies the content is inset within
  the shared card and remains inside the viewport.
- [x] Remove the duplicate floating username/ID beside the Edit user heading;
  keep the account identifier only in the Username field. The user-detail
  browser regression verifies the heading omits the login and the Username
  field appears exactly once.
- [x] Add a clear icon to the Vocabulary content heading and use the shared
  icon tint treatment for the Access levels and Email settings content headings.
- [x] Recheck heading icon presence and color across every System Settings
  content module for visual consistency.

## Priority 7: Finish the Email settings module

- [x] Add a top-level tab component with separate **Email settings** and
  **Password reset message** tabs. Keep SMTP configuration and test delivery
  in Email settings; put the localized password-reset subject/message editor
  in Password reset message. Keep the existing language selector within the
  reset-message tab.
- [x] Translate all Email settings and Password reset message labels, helper
  text, validation/errors, statuses, and button text when the UI language is
  Japanese; audit the other supported locale at the same time.
- [x] Verify the SMTP save/test workflow and each localized template remain
  usable after switching tabs and languages. The email settings browser check
  passes with an SMTP save and test send, validates English/Japanese template
  edits, and confirms unsaved edits survive an application-language change.

## Priority 8: Repair Documentation navigation in the running app

- [x] Reproduce the broken Documentation menu destination in the user's
  running environment; inspect the final URL, redirects, and console/network
  errors.
- [x] Make `/excel-convert-docs/` canonical and preserve the old prefix through
  the Vite proxy rewrite.
- [x] Verify the Japanese Documentation menu link in the running app opens
  `/excel-convert-docs/ja/docs/`; the Docusaurus return link resolves to the
  configured local application origin. English/Japanese pages, legacy-prefix
  routes, and the favicon return HTTP 200 through the local app proxy.

## Carry forward open v9 work

- [ ] Complete the route, data ownership, authentication, upload, archive/XML,
  storage, dependency, accessibility, and operational recovery audit; fix all
  critical/high findings and document evidence and residual risks.
- [ ] Define and implement upload-time owner/Base snapshots, file hashes,
  timestamps, artifact metadata and collision-safe original/translated
  filenames; retain owner-scoped preview, download, and deletion.
- [ ] Inventory and organize remaining source files by module without changing
  public behavior. API tests are grouped under `project/apps/api/test/modules/`
  and browser tests under `tests/e2e/features/`; organize web tests under
  `project/apps/web/test/features/` and update all commands.
- [x] Run PostgreSQL and ibisOffice as native CMD services alongside the
  already-native API and web processes; document startup, health checks, and
  private preview routing without using Docker builds.
- [ ] Complete English/Japanese Docusaurus module guides with annotated real
  screenshots, prerequisites, roles, field/button behavior, outcomes, errors,
  recovery steps, and Mermaid process diagrams.
- [x] Publish bilingual database architecture, an ERD, all 21 application table
  designs, and software/infrastructure BOMs. Schema/lockfile checks and four
  browser cases cover both languages, light/dark modes, and keyboard scrolling.
- System Settings progress: the English and Japanese guides now document that
  changing the application language preserves unsaved password-reset template
  edits. The 2026-12-06 documentation update adds annotated application
  screenshots for sign-in, workspace, translation settings, history actions,
  vocabulary, access levels, email settings, profile, and notifications; adds
  English/Japanese profile, notifications, and local development guides; and
  adds process diagrams. Earlier browser checks across nine routes per language
  missed blank screenshot backgrounds. The screenshots and numbered overlays
  now render together, with automated pixel and alignment checks in seven guides
  per language at desktop and mobile widths. Screen-reader testing, the remaining
  user-facing module guides, and broader security/file-handling documentation
  are still open.
- [ ] Finish security and file-handling documentation, update the README and
  `project/docs/TECHNICAL.md`, and keep all claims tied to tested behavior.
- [ ] Reach and report 90–100% measured coverage for the agreed backend and
  frontend files, with exclusions and uncovered high-risk paths stated
  explicitly. Do not use a percentage target as a substitute for meaningful
  assertions.
- [x] Triage the existing frontend failures recorded in v9 and resolve or
  explicitly document each one.
- [ ] Run all API, web, browser, migration, documentation, and coverage checks;
  review the complete diff, update the changelog, then commit, push, and open a
  PR to `main`. Merge only after required checks and review pass.

## Current evidence and constraints

- Current credential-free browser baseline passes 266/266 after repairing
  stale navigation, login, API-path, history, and layout fixtures. Real-login and
  separately deployed-stack specs are excluded, not counted as passing.
- The five reviewed code-level security findings have fixes and focused
  regression evidence. Sign-out now revokes the current application token;
  PostgreSQL and restart tests preserve other sessions and running jobs.
  Missing access-policy tables and rows fail closed. Reset links require HTTPS
  outside loopback development addresses. Independent provider SSO sessions
  and dependency advisories remain separately scoped.
  Container dependency installation also reported high and critical advisories
  that have not been independently triaged for reachability.
- HTTP permission regression checks pass: 22 allowed/denied cases across
  history, preview, download, job lifecycle, profile updates, notices and
  progress, plus settings/admin/upload guard cases. Denied operations return
  403 before data-service access. This does not close the exhaustive
  live-database/UI-action audit.

- Reset-email branding now reads `VITE_SYSTEM_TITLE` on the API, matching the
  web title configuration. Local API and web environment files must use the
  same value; mail-client verification remains deferred.

- SheetJS now uses the vendor's pinned 0.20.3 CDN tarball rather than the
  outdated public npm `xlsx` package. The lockfile records SHA-512 integrity;
  API build and workbook-preview parsing checks cover Unicode values across
  multiple sheets. `npm audit --omit=dev` no longer reports `xlsx`, but 20
  other advisories remain to be triaged, so the dependency audit is still open.

- Password-reset emails now include a styled HTML version with a localized
  reset button alongside the existing plain-text message. Custom template text
  is escaped for HTML. Email-client rendering and delivery remain unverified.

- Reset emails now use a single validated origin, selected from
  `PASSWORD_RESET_ORIGIN` or the first `WEB_ORIGIN`, instead of concatenating
  the complete CORS origin list. Non-loopback HTTP origins are rejected before
  reset tokens are created. Live reset and multi-origin checks remain open.

- Email test delivery now maps SMTP authentication (including response 535)
  and connection failures to user-readable, localized messages without showing
  raw server responses. Live delivery and error verification remain deferred.

- Fixed the Email settings save payload to exclude the response-only
  `hasPassword` field, which caused an unexpected-field validation error.
  A real SMTP save and test delivery remain to be verified.

- Artifact deletion now creates a durable cleanup receipt in a database trigger,
  rejects processing-job deletion in both the API and database, and retries
  bounded cleanup for generated paths. Paths outside the active `DATA_DIR`
  remain queued for operator review. A read-only local inventory found 32 jobs
  with paths outside the current layout and no matching source file at the
  expected native location. Do not delete, rewrite, or claim those artifacts
  recovered until their storage volume and content are independently verified.
  Migration and build succeeded;
  failure, race, restart, and legacy-path verification remain deferred.

- Translated inline strings now remove stale phonetic annotations just as
  translated shared strings do. Workbook regression tests pass, and the user
  confirmed the translated workbook opens without a repair prompt.

- Original and translated download routes now generate collision-resistant
  timestamp/job-ID names, and Translation History exposes original downloads.
  Jobs predating snapshots use job creation time. Download, Unicode, proxy,
  owner-isolation, and browser checks remain deferred.

- Added nullable uploader username/GID and Base ID/code snapshot fields to
  resumable sessions and jobs. New sessions capture them in a server-side
  database read and completion copies the original values. Direct multipart
  reception also captures this snapshot before reading bytes. Existing rows
  stay unknown. Migration and API build succeeded;
  real-database, replay, concurrent Base-change, and legacy-upload coverage are
  still required, along with the remaining hash and artifact work.
- New resumable and legacy uploads now compute a whole-file source SHA-256
  from a stream and store it on the job. Existing jobs remain null; digest
  verification, failure/retry coverage, and performance checks are deferred.
- Database triggers reject modifications to captured identity snapshots and
  source hashes; null historical values can still be backfilled from evidence.
  Trigger behavior and migration rollback remain unverified.

- Sign-out now revokes the current API token; see audit finding V10-AUTH-01.
  A rejected or otherwise unconfirmed sign-out shows a warning after local
  cleanup, including when the server responds with 401.

- Upload-session status and cancellation remain owner-scoped and available
  after the create-jobs capability is revoked; creation, chunk transfer, and
  completion remain guarded. Revocation and cross-owner checks remain deferred.

- Pending-job starts and failed-job retries now require both job access and the
  create-jobs capability; corresponding Workspace actions are hidden without
  create permission. Allowed/denied UI and route checks remain deferred.

- The latest full API run passed 263 tests with seven environment-gated skips.
  Separate disposable PostgreSQL rehearsals for populated Base and full-name
  upgrades passed. Environment-gated coverage remains incomplete.

- Job settings and processing now use the vocabulary visibility policy instead
  of limiting group selection to the job owner's own groups. Access is checked
  again at job start and processing; functional verification remains deferred.
  Cover same-Base and cross-Base sharing, moderator administrator-owned groups,
  unassigned accounts, mismatched languages, and policy changes after selection.

- Vocabulary isolation now treats an unassigned account as owner-scoped when
  sharing is disabled and prevents moderators from editing another unassigned
  user's group. Route and real-database verification remains deferred.

- Added the existing create-jobs guard to the legacy REST text-extraction route,
  which previously checked authentication but did not check that capability.
  Allowed and denied route verification remains deferred with the access audit.

- The DrawingML writer places shape auto-fit before 3D text settings and the
  direct extension list. Workbook regression checks passed; the user confirmed
  the translated output opens without repair and shape text is visible.

- The frontend integration suite passed 14/14 on 2026-12-05 after updating
  fixtures for effective access policies, real sign-in inputs, the current
  profile and Vocabulary layouts, and the deliberate removal of user-list Base
  and enabled filters. Search, sorting, paging, and legacy filter removal are
  still asserted. This is not a full browser-suite or real-account audit.

- Current-source workbook regression tests include a case for workbooks without
  calculation settings: new settings must precede pivot-cache and other later
  workbook elements. This addresses XML ordering independently of the unresolved
  Excel repair report and does not verify formula results on first open.

### Debugging update — 2026-12-05

- [x] Reproduced the Documentation failure in the browser: the app always
  linked to `/excel-converter-docs/` even when the Docusaurus dev server was
  serving Japanese under `/excel-converter-docs/ja/`. The app menu now selects
  the matching English or Japanese documentation path.
- [x] Confirmed the Japanese production site renders translated document pages.
  A locale-only Docusaurus dev server returned 404 for the other locale; the
  local docs command now builds and serves the bilingual static site, and the
  app menu targets the selected locale's guide directly. Both docs routes
  render through the Vite proxy without browser errors.
- [x] Reproduced the Vocabulary layout and duplicate username source: the
  Vocabulary module lacked the shared System Settings outer card, and the user
  name appeared beside the Edit user heading as well as in its field. Both UI
  issues are corrected in source; a signed-in visual check remains open.
- [x] Found 485 phonetic runs and 292 phonetic-property nodes in the provided
  translated workbook's shared strings. Translated shared-string copies now
  remove phonetic annotations whose source-character offsets no longer apply;
  a focused regression case covers a translated copy while preserving the
  original shared value.
- [x] Located the exact job source and output in `project/apps/api/data`:
  `92474eb1-6f4b-4348-a5d9-8b0e4ac75501.source.xlsx` (3,230,604 bytes) and its
  translated output (3,094,367 bytes). Its output changes phonetic metadata in
  117 translated shared-string entries.
- [x] Excel's repair log for that output names shared strings and drawings
  2/4/5/6/7. Those five drawings contain grouped shapes and receive `spAutoFit`;
  drawing1 is ungrouped and absent from the repair log. This narrows the drawing
  investigation to grouped-shape changes, but the correlation is not proof.
  Excel repair is not marked fixed until a generated workbook opens cleanly.
- [x] Verify the “Resize shape to fit text” behavior in Excel on first open;
  the user reports that toggling overflow causes a resize that does not happen
  when the workbook is first opened. Existing OOXML checks alone do not prove
  first-open shape geometry.
- [x] Web and bilingual docs production builds succeeded; the focused workbook
  output test file passed 11/11 after adding the phonetic-annotation case.
- [x] Changed `npm run docs:dev` to build and serve the bilingual static site;
  the app Documentation link now targets `/docs/` in English or `/ja/docs/` in
  Japanese. The standard command and both proxy routes were verified after
  restart.

- The v9 changes to date added maximize/restore controls to Workspace and
  Translation History workbook previews, administrator Base pagination,
  System Settings access-level reference UI, English/Japanese Docusaurus
  foundations, and history density/navigation updates.
- Browser E2E tests have been moved to `tests/e2e/features/`; API tests and
  their upload fixtures have been grouped by module/support. The API run
  completed with 220 passing, 7 skipped tests, and no failures. The PostgreSQL-
  and proxy-only skips require disposable environment configuration.
- The focused History, Workspace preview, and System Settings run passed
  18/18. The broad frontend integration suite still has failures in workspace
  navigation, user management, and profile behavior; see v9 evidence.
- The workbook-output regression suite passes 10/10. The web production build
  and English/Japanese Docusaurus builds pass. API and web are running as
  native CMD processes; the API endpoint and web preview return 200, and an
  OPTIONS preflight from the web origin returns 204 with the expected CORS
  allow-origin header.
- The translated workbook repair report is still unresolved. Formula-refresh
  behavior remains unverified from the user-provided screenshots. Reproduce
  the repair report from a representative workbook before claiming it is fixed. The
  writer now requests automatic full formula calculation on open, and focused
  tests confirm existing formula text is preserved.
- Workbook output now enables DrawingML shape auto-fit and text overflow in
  selected worksheet drawing parts. The grouped/ordinary shape regression and
  workbook OOXML tests pass; Excel open/save compatibility remains unverified.
- Docusaurus now uses `/excel-converter-docs/`; the app menu link chooses the
  selected English or Japanese locale, the return link,
  localized Documentation label, and branded favicon are implemented. English
  and Japanese production builds pass, and the native app, docs, Japanese docs,
  and favicon routes returned HTTP 200 through Vite. Production hosting still
  needs its web-server route and configured application origin.
- The access-policy implementation evidence above supersedes the earlier
  informational-only panel status; exhaustive enforcement verification is open.
- Normal development uses native processes for the four services as requested.
  A separate Compose project on alternate loopback ports was built solely for
  review verification without stopping or replacing the native services.
  Keep development previews private to the authenticated tailnet.

### Email and documentation route update — 2026-12-05

- [x] Split Email settings and Password reset message into top-level tabs;
  SMTP delivery/test controls remain together and the reset-message tab keeps
  the English/Japanese/Chinese template selector.
- [x] Translate Japanese and Chinese email form controls, helpers, validation,
  loading/retry, and save/test statuses. Correct broken default templates.
- [x] Remove borders/boxes from Vocabulary, Access levels, and Email settings
  heading icons; align their glyph colors and verify the email tabs at 320px.
- [x] Set Docusaurus to `/excel-convert-docs/`; Vite rewrites the legacy prefix
  locally. Traefik configuration was deferred and no example is retained.
- [x] Focused email/settings browser checks passed 3/3, including Japanese
  labels, tab validation, 320px layout, and heading icon consistency. The
  running Japanese app menu opened Docusaurus at the canonical path. Local
  English/Japanese pages, both legacy alias routes, and the favicon returned
  HTTP 200. A deployed Traefik upstream is not configured here, so deployed
  routing still needs validation there.
- [ ] Exercise a successful SMTP save and test send against a disposable SMTP
  endpoint; current focused UI checks cover validation and disabled states.

### Exact workbook repair investigation — 2026-12-05

This historical investigation was superseded by the confirmed fixes below.

- [x] Captured Excel repair logs for the named H-H1136 translated workbook;
  logs report `sharedStrings.xml` and drawings 2, 4, 5, 6, and 7. The earlier
  output log reports the same string/drawing repair pattern for drawings 2, 4,
  and 5.
- [x] A part-by-part comparison of source, historical output, and a fresh
  current-writer output found 325 identical package-part names and no
  relationship or content-type changes. The fresh output passed the app XML
  validator, but Excel COM rejected it with `0x800A03EC`; no recovery log was
  produced. Excel later rejected historical copies after a repaired workbook
  was already open, so the comparison could not isolate a confirmed defect.
  Keep workbook repair and first-open shape behavior open until a reliable
  Excel open/repair/save A/B check identifies the cause.
- Focused task5 tests reported 11/11 passing against existing `dist`, but the
  source API build failed while the access-policy module was still being added.
  Treat those test results as non-current-source evidence; rerun after the
  current access-control build completes.

### Workbook repair, formula, and shape fix — 2026-12-06

- [x] Root cause of the Excel repair dialog: an isolated Excel COM A/B check
  (separate Excel process per open) showed the historical output opens cleanly
  once only `xl/sharedStrings.xml` is restored; bisection narrowed it to a
  rich-text string whose translation went into the first run while the other
  runs became empty `<r><rPr>…</rPr><t></t></r>`. Excel rejects empty text
  runs (both `<t></t>` and `<t/>`), and its recovery also rewrites drawings,
  which is why drawings 2/4/5/6/7 appeared in the log. The writer now drops
  emptied runs in shared, cloned shared, and inline strings (keeping one empty
  `<t>` when the whole string is empty). A fresh output of job `92474eb1` with
  268 translations passes the validator and opens in Excel with no repair
  prompt.
- [x] Stale formula results: `M65 = M3` and eight other direct references
  cached the old Japanese text. The writer now refreshes cached results of
  single direct references (same-sheet, `Sheet!A1`, quoted, absolute) to
  translated cells and resolves reference chains; shared/array/data-table,
  computed, numeric, circular, and unselected-sheet formulas are left alone, and
  `fullCalcOnLoad` remains as a fallback. Fresh output has 0 stale direct
  references, and Excel shows "Operation Standard" in M65 on first open.
- [x] Shape auto-fit on first open: Excel does not re-run auto-fit when a
  workbook opens; it uses stored geometry. Measuring all 86 text shapes by
  toggling AutoSize in Excel showed translated ungrouped shapes up to 3x too
  short (for example 17.5pt instead of 55.3pt). The writer now estimates wrapped
  text height (font size, Latin font width, insets, word wrapping; calibrated
  against Excel's refit) and grows only translated, ungrouped, horizontal,
  unrotated shapes, moving the anchor's bottom row/offset using worksheet row
  heights. Re-measured: no translated shape is shorter than Excel's own refit on
  first open. Remaining differences are slightly larger boxes (shapes are never
  shrunk) and grouped digit boxes that differ identically in the untouched
  source workbook. Grouped shapes are not resized because that requires group
  coordinate scaling; this limitation is documented.
- [x] Output validation accepts only height growth of ungrouped shapes (`cy`
  and the bottom anchor row/offset); all other geometry must stay identical.
- [x] Workbook tests pass 17/17 (empty-run, empty-string, formula-refresh, and
  shape-growth cases added); the full API suite reports 239 passing, 7 skipped
  (disposable-database gated), and 0 failures.
