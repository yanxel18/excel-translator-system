# Version 8 implementation plan

Created: 2026-12-05. Status: In progress.
Task tracker: [todo-v8.md](todo-v8.md).
PR target selected by the user: `main`.

## Objective

Finish the requested Excel Translator access-control, first-deployment,
password-recovery, interface, documentation, test-coverage, and local-development
work. Keep requirements and evidence visible in `todo-v8.md`; do not mark an
item complete without its acceptance checks.

## Workstreams and order

| Phase | Work | Exit criteria |
|---|---|---|
| 1. Navigation correction | Place Vocabulary only in the System Settings section menu; expose System Settings entry for non-admins while limiting their section menu to Vocabulary. Preserve admin and moderator vocabulary edit rights. | **Complete:** focused browser suite passes 14/14, including direct route, nested nav visibility, role visibility, and 320px layout. |
| 2. Fine-grained access | Define permission keys and defaults for the three roles; persist the policies; expose administrator checkbox management; enforce permissions at API boundaries and in navigation/actions. | Matrix round-trips through API and UI; denied operations fail server-side; default General User and Moderator behavior matches `todo-v8.md`. |
| 3. Vocabulary sharing | Add an administrator-controlled shared-across-Bases setting with safe default enabled; apply it to list/read/write APIs and the vocabulary page. | Cross-Base visibility behaves consistently when enabled and disabled; moderator cannot read administrator-owned groups; tests cover Bases and roles. |
| 4. First deployment and auth | Finish fresh database setup documentation, first-admin initialization verification, SMTP settings, localized reset templates, Hybrid/OIDC rules, abuse/rate handling, and reset-link lifecycle checks. | Fresh database creates one first administrator; subsequent starts do not offer setup; local reset link succeeds once and expires; OIDC-only is blocked; SMTP errors are safe. |
| 5. Interface completion | Recheck dialogs, profile, history density, branding, metadata, icon consistency, navigation, route loading, skeletons, and responsive layouts. | Focused browser checks cover English/Japanese/Chinese, keyboard use, light/dark themes, and narrow widths. |
| 6. Coverage and docs | Establish backend and frontend coverage reporting; add focused tests for changed behavior and increment coverage toward 90–100%; reconcile README, API/web docs, deployment docs, task trackers, and changelog. | Coverage report is reproducible; measured coverage meets the target or exact remaining uncovered scope is documented; docs match code. |
| 7. Local services | Keep API/web as host processes. Install/configure host PostgreSQL and run the preview bundle with a host server; retain Docker PostgreSQL data until a verified backup/import is complete. | All four services run outside Docker; database contents and workbook preview remain intact; documented one-command startup/shutdown is tested. |
| 8. Release | Run full builds, unit/integration/browser suites, migration checks, diff review, and security review. Commit/push, open PR to `main`, and merge after checks pass. | Green required checks, reviewed PR, successful merge, and updated changelog/docs. |

## Current state

- Vocabulary is nested in the System Settings section menu. The workspace
  sidebar has no Vocabulary entry; non-administrators can open System Settings
  and see only Vocabulary. The former Workspace breadcrumb was removed, and
  the content column now shrinks correctly on mobile. Focused browser tests
  pass 14/14.
- The Email settings panel title now matches its menu entry. SMTP delivery,
  localized templates, and test delivery have separate sections; reset-link
  template, port, sender, and authentication requirements guard saving, and
  test mail requires valid, saved, enabled settings. Panel and responsive tests
  pass as part of the 27/27 Settings and Vocabulary suite.
- Role assignment and coarse API-enforced vocabulary visibility/edit rules are
  present; per-role configurable permission checkboxes and the Base-sharing
  switch remain unfinished.
- SMTP settings, reset endpoints, localized templates, first-admin setup, and
  broad UI updates are in the branch; real SMTP delivery remains unverified.
- The API and web app run directly on the host. PostgreSQL and the preview
  service still run in existing containers because PostgreSQL is not installed
  locally and the preview is currently served by Nginx. Do not remove or
  recreate the PostgreSQL volume during migration.
- Do not open or merge a PR until the remaining requirements and full checks
  are resolved.
