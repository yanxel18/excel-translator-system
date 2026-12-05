# Version 10 implementation plan

Created: 2026-12-05. Status: In progress.
Task list: [todo-v10.md](todo-v10.md).
Version 9 remains preserved in [todo-v9.md](todo-v9.md) and [plan-v9.md](plan-v9.md).
The user selected `main` as the PR target. The user also requested all four
services run as native CMD processes rather than Docker builds.

## Goal

Make translated workbooks open cleanly and display updated formula results,
automatically fit translated shape text, expose the bilingual Docusaurus site
under `/excel-convert-docs/`, and make administrator-configured access levels
enforceable. Finish the v9 audit, upload, organization, documentation, and
coverage work without losing its open tasks.

## Work order

### Phase 1: Establish workbook regression cases

1. Obtain or reconstruct the workbook pattern represented in the repair dialog.
   Preserve the screenshot's evidence: Excel reports unreadable content in
   `/xl/sharedStrings.xml` and drawing repairs in `drawing2.xml`, `drawing4.xml`,
   and `drawing5.xml`.
2. Inspect the translation assembly pipeline and compare source and output ZIP
   entries, relationships, XML namespaces, rich strings, and drawing references.
3. Create small deterministic fixtures that isolate shared-string changes,
   multiple drawings, grouped shapes, and formula references. Keep original and
   translated expectations explicit in tests.

**Gate:** a focused regression reproduces the repair/stale-value defect before
the fix and proves valid package structure and expected cell values after it.

### Phase 2: Repair OOXML fidelity

1. Correct the smallest assembly step shown by the repair log; preserve all
   untouched package entries and existing rich text/relationship data.
2. Validate ZIP integrity, XML parsing, relationship targets, content types,
   shared-string counts/indexes, and drawing references.
3. Add a compatibility check that opens and saves the generated fixture with
   Excel when available. Record the exact Excel version; do not infer Excel
   compatibility from XML parsing alone.

**Gate:** the translated fixture opens without a repair prompt and preserves
translated and untouched workbook content.

### Phase 3: Formula calculation behavior

1. Reproduce a formula such as `=M3` whose displayed reference remains stale
   until the user double-clicks the cell and presses Enter. Inventory formula
   preservation, cached values, workbook calculation properties, and formulas
   that refer to translated shared-string cells.
2. Choose the narrowest safe strategy: recalculate a tested formula subset in
   the pipeline where deterministic, and use full recalculation on open for
   formulas requiring Excel's calculation engine. Ensure displayed values are
   current on first open without manual cell edits. Preserve formula text and
   identify unsupported/external references.
3. Test direct cell links, formula chains, translated source text, selected
   sheets, and untouched sheets. Confirm first-open results without editing
   each formula cell.

**Gate:** formulas show correct current values immediately in the supported
Excel workflow and unsupported formulas remain intact with a clear behavior.

### Phase 4: Shape text fitting

1. Identify all writer paths that update text in DrawingML shape bodies.
2. Apply the requested “Resize shape to fit text” and “Allow text to overflow
   shape” body properties to all supported text-capable shapes while preserving
   unrelated formatting.
3. Test individual, grouped, and shared drawings; include long translated
   strings, mixed formatting, vertical directions, wrapped text, and unchanged
   text.

**Gate:** generated shapes contain valid OOXML and the target Excel options are
enabled for every supported translated shape text body.

### Phase 5: Configurable access policy

1. Finish the source-grounded route/action inventory and agree the capability
   matrix and Base vocabulary sharing semantics.
2. Add a versioned permission schema and seed safe defaults equivalent to the
   approved current policy. Keep unknown permissions denied and prevent a
   change from disabling the last usable administrator.
3. Add editable admin UI checkboxes for each capability under administrator,
   moderator, and general user, with short scope descriptions and
   validation/error states.
4. Enforce policy in API guards/services and make the frontend reflect the same
   effective permissions. Log administrative policy changes without storing
   secrets.
5. Add table-driven allow/deny tests for every protected API operation and UI
   capability, including Base boundaries and administrator-owned vocabulary.

**Gate:** edited policy survives restart, is auditable, and controls API and UI
behavior consistently for all three roles.

#### Phase 5 implementation status (2026-12-05)

Implemented the permission catalog shown in Access levels: create jobs, access
owned jobs, read/create/edit vocabulary, manage users and Bases, configure
system settings, update the user's own profile, and read notices/notifications.
Defaults preserve the previous API contract: Administrator has every
capability; Moderator can create jobs and vocabulary groups, access own jobs,
read vocabulary, edit non-administrator groups in their own Base, and update
their profile/read notices; General users can create jobs, access own jobs,
read vocabulary, update their profile/read notices, and cannot create/edit
vocabulary or manage users/system settings. Cross-Base vocabulary sharing is
enabled by default to preserve existing visibility; when disabled,
non-administrators read only same-Base groups, and Moderators still cannot see
Administrator-owned groups.

Policy edits use a versioned compare-and-swap update and a redacted
`ManagementAudit` event. Unknown or missing stored capabilities deny access;
the last Administrator retains user-management and policy-management access.
The profile API returns the signed-in role's effective capabilities for
navigation and action visibility. REST and GraphQL authorization retain
existing owner and Base checks. A known P2021 for the not-yet-created policy
table falls back to the former safe role defaults to keep legacy General-user
translation access during migration rollout; other database failures remain
errors. The focused API tests passed 12/12 and access-policy UI E2E passed 3/3, but exhaustive route/action
coverage and policy persistence across an API restart are still to be
verified before considering the Phase 5 gate fully closed.

The root agent applied the migration and restarted the native API during local
verification. CUA then showed the app shell, history, and System Settings; the
database had one `user` account at ADMINISTRATOR and another account at GENERAL.
The General-default browser assertion uses a mocked profile response and does
not certify the live GENERAL account's routes or policy persistence after that
restart.

### Phase 6: Documentation route and workbook guidance

1. Configure Docusaurus and the local proxy for `/excel-convert-docs/`; keep
   `/excel-converter-docs/` as a local rewrite and a Traefik redirect alias.
   Verify locale roots, deep links, static assets, Mermaid, and app return links.
   A Traefik dynamic configuration example is in
   `project/docs-site/traefik-dynamic.yml`; deploy verification still requires
   the target private upstream.
2. Keep the localized Documentation item in the app's left menu, the bilingual
   Docusaurus return link to `/excel-convert/`, and the Excel Translator
   converter SVG mark as the docs favicon.
3. Test locale paths, deep links, images, CSS/JS assets, Mermaid, redirects, and
   back/forward navigation under each supported prefix.
4. Document OOXML preservation, formula refresh, shape auto-fit/overflow,
   ownership/security, upload metadata, and recovery steps in English and
   Japanese. Add annotated screenshots from the verified implementation.

**Gate:** the complete bilingual site works beneath the prefix and links back
to the app; each documented workbook behavior matches tested code.

### Phase 6a: Finish Email settings and settings heading icons

1. Separate SMTP configuration/test delivery and localized password-reset
   message templates into clearly named top-level tabs.
2. Complete Japanese labels, helper text, validation, status, and action copy
   across both tabs; check all supported locales for gaps.
3. Add the missing Vocabulary heading icon, apply the established icon colors
   to Access levels and Email settings headings, and review every settings
   module heading for consistency.
4. Verify tab persistence, language switching, SMTP save/test, and localized
   template editing.

### Phase 7: Carry forward v9 audit and delivery

1. Finish upload metadata/storage/retention and source/web-test organization.
2. Complete module guides, Mermaid flows, technical docs, README, and the
   evidence-based system audit.
3. Triage all known frontend failures; run suites and builds on native CMD
   processes with PostgreSQL and preview service health recorded.
4. Measure backend and frontend coverage by agreed file scope, add meaningful
   tests toward the requested 90–100%, and list exclusions and residual risks.
5. Review every migration and changelog entry, document findings, then commit,
   push, open a PR to `main`, and merge only after checks pass.

## Dependency graph

```mermaid
flowchart TD
  REPRO[Reproduce workbook repair and formula defects] --> OOXML[Fix package assembly and add regression tests]
  OOXML --> FORMULA[Update formula refresh behavior]
  OOXML --> SHAPES[Enable shape text auto-fit and overflow]
  ACCESS[Audit routes and define capability matrix] --> POLICY[Persist permissions and role checkboxes]
  POLICY --> ENFORCE[Enforce policy in API and UI]
  OOXML --> DOC[Document verified workbook behavior]
  FORMULA --> DOC
  SHAPES --> DOC
  ROUTE[Configure docs subpath and app links] --> DOC
  AUDIT[Finish security and upload audit] --> V9[Carry forward metadata, source organization, and module docs]
  ENFORCE --> V9
  DOC --> QA[Bilingual docs, suite, coverage, and audit gates]
  V9 --> QA
  QA --> PR[Review, commit, push, PR to main]
```

## Decisions and safeguards

- Keep submitted filenames as metadata; generated storage paths must remain
  server-owned and collision-safe.
- Avoid a whole-workbook rewrite where a targeted OOXML patch preserves opaque
  Excel data more reliably.
- Never advertise cached formula refresh as actual recalculation unless a real
  calculation engine or tested supported formula evaluator produced the value.
- Keep all workbook preview and output ownership checks in place.
- Treat access checkboxes as an administrative interface to API-enforced
  policy, not as frontend-only visibility settings.
- Keep the documentation site private to the authenticated tailnet in remote
  previews; do not add Funnel or public exposure.
- Use native CMD processes for the four development services; do not invoke
  `docker compose up --build`.

## Open verification constraints

- The supplied workbook itself is not in the repository yet; create a minimal
  representative fixture or obtain the original workbook before claiming the
  Excel repair defect is fixed.
- Excel may not be installed in automated environments. Keep deterministic
  XML/package tests mandatory and record Excel open/save compatibility as
  unavailable when it cannot be exercised.
- Docusaurus/npm audit currently reports 24 findings (17 critical, 2 high,
  5 moderate); investigate applicability and upgrade options before release.
- The broad frontend suite currently has failures in route navigation, user
  management, and profile flows; release verification remains blocked on
  triage.

## Implementation progress

- Browser debugging reproduced the docs failure: the application used the
  default docs root for every user, and a locale-only Docusaurus dev server
  returns 404 for the other locale. The app navigation now opens the selected
  English or Japanese guide directly. The `docs:dev` command now builds and
  serves both locales. Both guides and their return links render through the
  Vite proxy without browser errors.
- Vocabulary is now wrapped in the shared System Settings card, and the
  duplicate username beside the Edit user heading has been removed. A signed-in
  visual confirmation remains open.
- The provided translated workbook contains 485 `<rPh>` phonetic runs and 292
  `<phoneticPr>` properties. Translation now drops those annotations from
  changed shared-string entries because their source-text offsets cannot
  describe translated text. The focused workbook test passes, but Excel repair
  is not certified: the exact source/output pair is now available, and the
  repair log names shared strings plus drawings 2/4/5/6/7. Those five drawings
  contain grouped shapes and receive `spAutoFit`; ungrouped drawing1 is not in
  the repair log. Treat grouped-shape auto-fit as the leading drawing
  hypothesis until a clean Excel open proves or disproves it.
- The root `docs:dev` command now builds and serves the bilingual static site
  because the single-locale live Docusaurus dev server returned 404 for other
  locale routes. The app menu opens `/docs/` or `/ja/docs/` based on the
  selected app language. The standard command has been run and both routes
  verified after restart.
- Keep first-open shape auto-fit as an open compatibility issue. The output
  contains the requested flags, but the user reports the shape only resizes
  after toggling text overflow in Excel.

- The workbook writer now sets automatic calculation mode and requests full
  recalculation on open while preserving formula text and any existing
  calculation ID. Focused API tests pass, but Excel first-open result refresh
  still needs a real-workbook check.
- Selected worksheet drawing parts now enable `spAutoFit`, horizontal overflow,
  and vertical overflow for every `bodyPr`, including grouped and ordinary
  shapes. Existing shape geometry and text runs are checked by regression
  tests. Excel open/save compatibility remains unverified.
- English and Japanese Docusaurus workbook-output guides and the technical
  reference describe these implemented behaviors. Docusaurus now uses the
  `/excel-converter-docs/` prefix, the app menu has a localized Documentation
  link, the docs navbar links back to `/excel-convert/`, and the Excel mark is
  the favicon. The local bilingual build, guide routes, return links, and
  native Vite proxy have been checked; deployed-host routing remains open.
- The Docusaurus English and Japanese production builds pass. Through the
  native Vite proxy, the app, English docs, Japanese docs, and favicon routes
  returned HTTP 200. Production hosting still needs a web-server route and the
  deployed application origin configured for the return link.
- The exact source/output workbook pair is available in the API data directory.
  Excel's repair warning still is not reproduced on a fresh generated output;
  do not claim the `sharedStrings.xml` or DrawingML repair defect is resolved.
