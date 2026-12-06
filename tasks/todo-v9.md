# Version 9 work tracker

Created: 2026-12-05. Status: In progress.
Plan: [plan-v9.md](plan-v9.md). Version 8 remains tracked in [todo-v8.md](todo-v8.md).

Latest status (2026-12-05): the v10 access policy implementation supersedes the
historical fixed-role findings below. Access levels now has English/Japanese/
Chinese labels throughout. All four development services now run natively;
the Docker database volume and protected migration backup are retained.
Future Traefik deployment is deferred; local subpaths are required and
implemented. Exhaustive audits, coverage and release gates are still open.

## Historical access baseline (superseded by v10)

Before the v10 implementation, there was no administrator-editable,
per-capability permission matrix. The historical observations below are not
the current configurable policy; use the Access control reference for defaults
and the v10 tracker for current verification evidence.

| Capability | Administrator | Moderator | General user |
|---|---|---|---|
| Create translations and manage own jobs | Yes; own jobs remain owner-scoped | Yes; own jobs remain owner-scoped | Yes; own jobs remain owner-scoped |
| View, preview, download, and delete translation history | Own jobs only | Own jobs only | Own jobs only |
| View vocabulary | All groups | All non-administrator groups, including groups in other Bases | All groups, read-only |
| Create or edit vocabulary | Any group | Non-administrator groups in the moderator’s own Base | No |
| Delete vocabulary | Any group | Non-administrator groups in the moderator’s own Base | No |
| Manage users, access levels, and Bases | Yes | No | No |
| Change sign-in, file limits, maintenance, and SMTP settings | Yes | No | No |
| Update own profile / local password | Own account; local password follows authentication mode | Same | Same |
| Read active maintenance notice and personal notifications | Yes | Yes | Yes |

History deletion currently removes both the source workbook and its translated
output for that owner-scoped job. A separate cross-Base vocabulary sharing
toggle and user-configurable capability checkboxes are not present yet.

## Requested work

### Permissions and system audit

- [x] Publish a standalone current access-level reference with source enforcement
  points and clearly marked gaps in `project/docs/ACCESS-CONTROL.md`.
- [x] Add an administrator-visible Access levels reference panel inside System
  Settings so role scope is visible while managing users.
- [ ] Audit all routes, UI actions, data queries, ownership checks, and current
  role behavior; record evidence and any discrepancy in `project/docs/`.
- [ ] Define a reviewed permission catalog for administrator, moderator, and
  general user, with a precise default allow/deny matrix and Base-sharing rules.
- [ ] Implement administrator-managed permission checkboxes and persist policy
  changes safely, including API enforcement and frontend affordances.
- [ ] Enforce the vocabulary sharing setting consistently in list/read/write
  routes, including moderator visibility of administrator-owned groups.
- [ ] Fix and regression-test every high or critical audit finding; document
  remaining accepted risks with evidence and owners.

### Upload, ownership, and file lifecycle

- [ ] Specify per-user upload ownership, retention, lifecycle, and metadata
  standards before changing storage paths or database fields. A proposed
  contract is in `project/docs/UPLOAD-ARTIFACT-CONTRACT.md`; implementation,
  failure handling, and verification are still open.
- [ ] Store auditable upload metadata linked to the immutable user and Base
  identity captured at upload time, plus the original name, UTC upload time,
  content type, byte size, hash, status, and original/translated artifact names.
- [ ] Adopt collision-safe timestamped names for original and translated
  downloads while preserving the submitted filename as metadata. Proposed
  pattern: `{safe-stem}_{UTC timestamp}_{job-id}_{original|translated}.xlsx`.
- [ ] Organize physical files by server-generated owner/job identifiers,
  enforce private permissions and bounded cleanup, and retain the existing
  owner checks for preview, download, and deletion.
- [ ] Add migrations/backfills, rollback notes, and tests for existing jobs,
  duplicate filenames, timestamp boundaries, user/Base changes, and deletion.

### Repository and test organization

- [ ] Inventory scattered source files and define module/folder ownership before
  moving code; preserve public imports and runtime behavior.
- [ ] Move web tests beside matching feature hierarchy under
  `project/apps/web/test/features/`.
- [x] Group API tests under `project/apps/api/test/modules/` and shared browser
  upload fixtures under `project/apps/api/test/support/`; update scripts and
  imports for the new paths.
- [x] Organize browser end-to-end tests under `tests/e2e/features/` and update
  Playwright discovery, source imports, and npm test commands.
- [ ] Update test/build configuration and imports after each move; do not mix
  broad source moves with permission or upload behavior changes.

### Documentation, diagrams, and audit reports

- [x] Scaffold a Docusaurus 3.10.2 site with English/Japanese locale routes and
  Mermaid rendering; add starter user guides, access/file/architecture references,
  and the initial technical reference.
- [x] Configure the locale switcher and repeatable Docusaurus build/typecheck
  commands; verify successful production builds for both `en` and `ja`.
- [x] Add English/Japanese database architecture, ERD, table designs, and a
  software/infrastructure bill of materials, checked against the schema and
  direct-dependency lockfiles.
- [ ] Complete all Docusaurus module guides with English and Japanese content,
  locale switching, localized navigation, and reproducible build instructions.
- [ ] Document every user-facing module with prerequisites, roles, steps,
  buttons and fields annotated on real screenshots, expected results, errors,
  and recovery steps.
- [ ] Add Mermaid diagrams for sign-in and first setup, authorization,
  upload-to-translation processing, history/preview/download/delete,
  vocabulary sharing, notifications, password recovery, and deployment.
- [ ] Document file handling, upload validation, storage isolation, ownership,
  metadata, retention/cleanup, workbook parsing, translated artifacts, and the
  security controls verified by the audit.
- [x] Create `project/docs/TECHNICAL.md` with the system architecture, modules,
  API/database contracts, runtime configuration, lifecycle flows, and ADR links.
- [x] Update the root README with product summary, prerequisites, setup, first
  administrator creation, local services, links to Docusaurus, tests, and
  contributor guidance.
- [ ] Keep screenshots and button annotations tied to the tested build; verify
  links, Mermaid rendering, English/Japanese content, and screen-reader labels.
  Automated image and alternative-text checks pass; screen-reader testing and
  verification of the remaining guides are still open.

### Direct history UI requests

- [x] Rename the left navigation item from “History” to “Translation history”.
- [x] Reduce translation-history row height and metadata density while keeping
  filename, status, actions, and usage values readable.
- [x] Verify the navigation label and compact rows at desktop and mobile widths.

### Preview and Base assignment follow-up

- [x] Add maximize and restore controls to every ibisOffice workbook preview
  entry point (Workspace and Translation History) and size the editor to the
  available viewport when expanded.
- [x] Ensure administrator user editing loads paginated Base results and can
  reassign a user beyond the first 50 Bases; show when the assignment applies.

### Delivery

- [ ] Run the complete API, frontend, and browser suites; publish measured
  coverage and audit results.
- [ ] Review migrations, file moves, documentation, and security-sensitive
  changes; commit and push the completed work, then open a PR to `main`.
- [ ] Merge only after required checks and review pass; update this tracker and
  the built-in/database changelog.

## Evidence recorded so far

- Current role behavior is grounded in `VocabularyService`, the admin-protected
  management controllers, owner-scoped job/history services, and route guards.
- The current role matrix is now published in `project/docs/ACCESS-CONTROL.md`
  and the Docusaurus access-control page; both state that configurable
  per-capability permissions and Base-scoped sharing are not implemented.
- Administrators now have an **Access levels** page in System Settings showing
  the current role matrix; it is explicitly informational until configurable
  API-enforced policy is implemented.
- The System Settings browser suite passes 14/14 cases, including a new check
  for the role matrix and the fixed-policy notice.
- Preview controls are verified in both History and Workspace, and Base-list
  pagination/reassignment is verified in System Settings: the focused run
  passes 18/18 browser tests. English and Japanese History guides describe the
  new maximize/restore controls.
- Browser E2E tests are now discovered under `tests/e2e/features/`; Playwright
  lists 261 tests in 35 files, and the History, Workspace preview, and System
  Settings focused run passes 18/18 after the move.
- API tests are grouped under matching module folders and shared browser upload
  helpers are under `test/support/upload-session/`. The full API run discovered
  226 tests: 219 passed, 7 were skipped because their disposable PostgreSQL or
  proxy environments were not configured, and none failed. The optional upload
  migration test now skips cleanly when its disposable database URL is absent.
- Docusaurus 3.10.2 was scaffolded with English and Japanese locale routes,
  Mermaid support, initial module/system docs, and `project/docs/TECHNICAL.md`.
  The first site build found a broken homepage link; after correction, the
  English and Japanese production builds and TypeScript check pass.
- The initial Docusaurus install reported 24 npm audit findings (17 critical,
  2 high, 5 moderate). Investigate applicability and available fixes before the
  dependency set is treated as accepted.
- The initial dependency finding is recorded in `project/docs/audits/` with
  remediation constraints; full route, storage, auth, accessibility, and
  operational audits remain open.
- The History nav label and row-density changes are implemented; the focused
  scrolling, responsive, label, and row-height browser test passes.
- The broader `tests/e2e/features/integration/frontend.test.ts` run previously had seven failing scenarios in
  sign-in/workspace navigation, user-management filters/actions, and profile
  password/identity flows. Track and triage them in the v9 audit instead of
  counting the focused History pass as full frontend verification.
- The official Docusaurus docs describe site internationalization and locale
  configuration for English/Japanese. Select the maintained release supported
  by the repository’s Node runtime when scaffolding the site.
- On 2026-12-06, browser-checked nine English and nine Japanese documentation
  routes, including Mermaid diagrams, with no reported console errors. The
  earlier image-load check missed blank screenshot backgrounds. A browser regression
  checks rendered screenshot pixels, overlay alignment, alternative text, and
  assets in seven guides per language at desktop and mobile widths. Navigation
  tests and the Docusaurus TypeScript check pass; screen-reader testing remains
  open.
