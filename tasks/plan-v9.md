# Version 9 implementation plan

Created: 2026-12-05. Status: In progress.
Task list: [todo-v9.md](todo-v9.md).
Version 8 is preserved in [todo-v8.md](todo-v8.md) and [plan-v8.md](plan-v8.md).
PR target requested earlier: `main`.

## Goal

Make role permissions understandable and enforceable, standardize per-user
workbook handling and metadata, organize source and tests by module, and publish
complete bilingual system documentation. Also rename and compact Translation
History.

## Current permission matrix

This is the source-observed baseline, not the future administrator-configurable
policy. Reconcile it with the previous requirements and API evidence before
turning it into defaults:

| Area | Administrator | Moderator | General user |
|---|---|---|---|
| Translation jobs | Can create and manage own jobs; jobs are not globally visible by role | Same | Same |
| Translation history | Can read/preview/download/delete own jobs | Same | Same |
| Vocabulary visibility | All groups | All groups not owned by administrators, across Bases | All groups, read-only |
| Vocabulary create/edit/delete | All groups | Non-administrator groups in own Base | None |
| Users and access levels | Full system administration | None | None |
| Bases | Create, edit, delete subject to assignment rules | None | None |
| Sign-in provider settings | Configure | None | None |
| File-processing limits | Configure | None | None |
| Maintenance schedule | Configure | None | None |
| SMTP and reset templates | Configure and send test email | None | Request reset only when local-password account and auth mode allow it |
| Profile and own credentials | Own account; password is subject to auth mode | Same | Same |
| Active notices and own notifications | Read | Read | Read |

All roles currently have owner-scoped job data. History deletion deletes the
source and translated files attached to that job. There is no configurable
permission checkbox model or administrator-controlled vocabulary-sharing switch
yet. The table above must be reconciled with the intended policy before
implementation; in particular, define whether moderators may read non-admin
vocabulary from other Bases and whether general users may continue seeing
administrator-owned vocabulary when sharing is disabled.

The current source-grounded access-level reference is published at
`project/docs/ACCESS-CONTROL.md`. It records current behavior and enforcement
points; it does not claim the planned configurable permission UI exists.

## Work order and gates

### Phase 1 — Finish and verify history density

Update the navigation label to “Translation history” and reduce row height by
shrinking cell padding, usage labels/bars, and redundant visual weight. Keep
actions keyboard-accessible and preserve the filename, status, usage, languages,
timestamps, and horizontal scrolling.

**Exit gate:** focused history tests pass at desktop and 320px; page menu and
heading use the same translated label; measured first-row height is lower than
the existing baseline without clipped controls.

### Phase 2 — Audit and publish the permission contract

Inventory every protected page, controller, guard, service query, mutation, and
user-owned object. Turn the observed matrix above into a capability catalog
(for example `users.read`, `users.manage`, `bases.manage`, `auth.configure`,
`files.configure`, `maintenance.configure`, `email.configure`,
`translation.create`, `history.read-own`, `history.delete-own`,
`vocabulary.read`, and `vocabulary.manage`). Define default role grants,
resource scope, and deny behavior. Keep administrators from gaining access to
other users’ workbooks solely because they administer the system.

**Exit gate:** one reviewed matrix maps every UI action and API operation to a
capability; tests prove both allowed and denied operations at API and UI layers.

### Phase 3 — Configurable access management

Add a versioned, database-backed policy model and an administrator UI with
explicit per-role checkboxes. Define bootstrap defaults and a safe fallback for
unknown/missing permissions. Enforce authorization in services/controllers;
hide or disable UI actions only as a usability layer. Audit every policy change
and protect the last usable administrator.

**Exit gate:** policy changes persist across restart, audit records identify the
actor/change, and a role-capability matrix test covers every protected route.

### Phase 4 — Upload metadata and file lifecycle contract

Before changing storage, map current `UploadSession` and `TranslationJob`
fields, storage paths, cleanup, preview, downloads, and owner checks. Define a
stable artifact contract. Keep a foreign-key owner ID and capture immutable
upload-time identity/Base metadata needed for audit even if the account’s GID or
Base changes later. Keep untrusted filenames as metadata only; storage paths
must use server-generated IDs.

Use UTC timestamps and a unique job ID in download filenames, for example
`{safe-stem}_{YYYYMMDDTHHmmssZ}_{job-id}_{original|translated}.xlsx`. Preserve
the supplied filename separately and do not derive storage paths from it.
Decide whether a new artifact table is justified before migration; avoid
duplicating `TranslationJob` fields without a query or lifecycle need.

**Exit gate:** fresh and upgraded database paths work; metadata distinguishes
original from translated artifacts; timestamped names are collision-safe;
ownership, cleanup, recovery, and retention are tested.

### Phase 5 — Source and test organization

Inventory files and establish domain ownership. Move small vertical slices with
imports and tests updated together. Target web tests under
`project/apps/web/test/features/<feature>/`, API tests under
`project/apps/api/test/modules/<module>/`, and browser end-to-end tests under
`tests/e2e/features/<feature>/`. Keep build config, snapshots, and generated
files out of source modules. Do not mass-move everything in one change.

**Exit gate:** commands discover all tests from the new paths; no duplicated or
orphaned tests; frontend/API builds and the full suite pass after each move set.

### Phase 6 — System audit and remediation

Review authentication, authorization, file upload and parsing, archive/XML
handling, path safety, stored artifacts, retention, secrets, SMTP, OIDC, CORS,
logging, dependency health, migrations, accessibility, and operational recovery.
Record a finding register with evidence, severity, affected module, fix, and
retest. Fix all critical/high findings and agreed medium findings before the
documentation release. Keep accepted residual risks explicit.

### Phase 7 — Docusaurus and technical documentation

Use a maintained Docusaurus release compatible with the repository’s Node
runtime. Configure `en` as the default locale and `ja` as the Japanese locale.
Build the static site locally and verify both routes; do not expose it publicly
without the existing private-preview constraints being met.

Write module guides with real application screenshots, numbered annotations
for buttons and fields, role prerequisites, expected outcomes, failure states,
and recovery steps. Add Mermaid diagrams for architecture, permissions,
first-run setup, upload and processing, workbook translation, history and file
actions, vocabulary, email recovery, notifications, and deployment. Add file
security and verified audit material. Create `project/docs/TECHNICAL.md` and
update the root README with setup, developer commands, and doc links.

**Exit gate:** English/Japanese builds pass, every documented page and diagram
renders, screenshots match the verified UI, navigation links work, and technical
claims trace to code or test evidence.

Foundation completed: Docusaurus 3.10.2 is configured for `en` and `ja`, with
Mermaid enabled, initial installation/history/settings/access/file/architecture
pages, and `project/docs/TECHNICAL.md`. Both locale builds and site typecheck
pass; the homepage link was corrected after the first build caught it. Open
gates: current dependency audit, screenshots and button annotations, complete
per-module workflows, and a full technical/security audit.

### Phase 8 — Release

Run focused and complete suites, backend/frontend builds, migration tests,
coverage reporting, documentation builds for both locales, accessibility checks,
and final security/diff review. Update the changelog for each completed user-
visible slice. Then commit, push, open a PR to `main`, and merge after review.

## Dependencies

```mermaid
flowchart TD
  H[History label and density] --> HQA[History responsive verification]
  AUD[Permission and security audit] --> MATRIX[Reviewed capability matrix]
  MATRIX --> ACL[Policy storage, admin checkboxes, API enforcement]
  FILEAUD[Upload and storage inventory] --> CONTRACT[Metadata and naming contract]
  CONTRACT --> DB[Schema and migration]
  DB --> STORE[Per-user artifact organization]
  AUD --> FIX[High and critical remediation]
  ACL --> DOC[Document verified access and system flows]
  STORE --> DOC
  FIX --> DOC
  ORG[Source and test inventory] --> MOVE[Incremental module/test moves]
  DOC --> DOCQA[English/Japanese Docusaurus and README QA]
  MOVE --> REL[Full verification and PR]
  DOCQA --> REL
  HQA --> REL
```

## Risks and safeguards

| Risk | Safeguard |
|---|---|
| Documentation could claim permissions the API does not enforce | Link each rule to a guard/service and route-level test before publishing it |
| GID/Base can change after upload | Preserve immutable owner ID and capture the upload-time identity/Base snapshot used for audit |
| Timestamped names can collide or leak user input | Use UTC plus job ID; sanitize only for presentation; never use display names as paths |
| Moving files breaks build/test discovery | Move by feature/module in small slices; run the owning test command and build after each slice |
| Bilingual docs drift | Require both locale builds and page/link coverage at the release gate |
| “Full audit” is mistaken for proof of no vulnerabilities | Keep a scoped finding register, evidence, remediation, retest, and explicit residual risks |

## Current implementation state

- Navigation and history row density changes are implemented. The focused
  history scrolling, responsive, label, and row-height test passes; the web
  production build passes.
- IbisOffice workbook previews in Workspace and Translation History now expose
  maximize/restore controls; admin user editing fetches all Base pages and saves
  the selected Base. Focused browser verification passes 18/18 across preview,
  Base reassignment/pagination, and settings flows; the bilingual History guide
  now describes the preview controls.
- The broad frontend browser run still has seven failures outside the focused
  History scenario, involving sign-in/workspace navigation, management filters
  and actions, and Profile flows. Include them in Phase 6 audit and retest.
- V8 permission levels are fixed in source; the detailed configurable matrix is
  still outstanding. The baseline above is recorded to make the current model
  visible while the target policy is reviewed.
- Uploads currently use server-generated job IDs for storage filenames in a
  shared `DATA_DIR`; the database records owner, submitted filename, size, MIME,
  storage paths, and job timestamps. It does not snapshot GID/Base on the job
  or expose timestamped original/translated filenames as persisted artifact
  metadata.
- No Docusaurus site exists yet. Official Docusaurus documentation currently
  documents native i18n configuration and locale-specific site builds.
