# Version 8 requested work

This tracker captures the user’s Version 8 requests and subsequent corrections.
Version 7 work remains in [todo-v7.md](todo-v7.md). Mark an item complete only
after its acceptance criteria and verification pass. Status reflects the
current branch, not a release certification.

## Access control and vocabulary

- [ ] Implement configurable, per-role permission checkboxes for
  administrator, moderator, and general user, and enforce each permission in
  both views and API routes.
- [ ] Keep vocabulary visible to all users by default; let administrators
  toggle sharing across Bases. When sharing is off, restrict vocabulary to
  the user’s Base and apply the defined CRUD permissions.
- [ ] Keep moderator vocabulary editing separate from administrator-owned
  vocabulary; keep general users read-only.
- [x] Move the Vocabulary entry out of the workspace sidebar and into the
  System Settings page’s own section menu, while retaining access for
  non-administrators. The old Workspace breadcrumb was removed so the page
  remains inside the System Settings navigation context.
- [ ] Verify role assignment, last-administrator protection, and every
  permission against both the UI and API.

## Authentication and first deployment

- [x] Remove sample test-account credentials from the sign-in screen.
- [x] On an empty database, show first-time administrator and Base setup;
  suppress it after initialization. The installer secret is available inside
  the API host/container.
- [x] Run database migrations automatically during Compose deployment and
  document first setup.
- [ ] Finish database first-run configuration guidance and verify fresh-database
  setup end to end.
- [x] Configure SMTP host, port, security, sender, and localized reset templates
  in System Settings; encrypt stored SMTP passwords.
- [x] Finish the Email settings panel title, responsive layout, grouped SMTP
  controls, reset-template validation, saved-state handling, load retry, and
  test-email prerequisites.
- [x] Send one-time, expiring reset links for eligible local-password accounts.
- [x] In OIDC-only mode, direct password changes and recovery to the
  administrator; in Hybrid mode, allow local-password accounts only.
- [ ] Verify reset delivery with a real configured SMTP service and cover
  account-eligibility and failure cases end to end.

## Interface and branding

- [x] Compress the Translation History layout so more rows fit onscreen.
- [x] Add an icon to the Changelog title.
- [x] Make the profile layout responsive and add the requested identity,
  metadata, and usage presentation.
- [x] Make the product title configurable through environment settings; replace
  the mark and favicon with an Excel-inspired SVG.
- [x] Improve page metadata and private-app crawler directives.
- [x] Add smooth scrolling, sidebar collapse, route progress, and loading
  skeletons.
- [x] Use consistent, softer text colors and neutral metric values.
- [x] Use the same muted icon color as other System Settings icons in both the
  left section menu and File processing / Maintenance notices panel headings.
- [x] Align and add icons to dialog actions; review dialogs that lacked icons.
- [x] Add Excel icon and workbook metadata to the preview title.
- [ ] Recheck all remaining dialogs and loading routes for alignment, icon
  consistency, keyboard focus, and narrow-screen behavior.

## Quality, documentation, and delivery

- [ ] Build a reliable backend and frontend coverage report and raise coverage
  to the requested 90–100% range; record measured results rather than estimates.
- [ ] Update all user and operator documentation for the finished behavior.
- [ ] Complete the remaining work, run full checks, and review the branch.
- [ ] Commit and push the completed work, open a PR targeting `main`, and merge
  only after the checks and review pass.

## Local development services

Latest request (2026-12-05): root `npm run dev` now starts all four services
natively. PostgreSQL was backed up and restored with all 21 public table
contents verified before the old project containers were stopped. The Docker
volume is retained. See v10's latest-request section for evidence; do not use
Docker to refresh this development stack.

- [x] Run all four services (PostgreSQL, API, web, workbook preview) as host
  processes instead of Docker containers.
- [x] Run the API and web app as native Node/Vite processes to avoid Docker
  rebuilds during app development.
- [x] Replace the PostgreSQL and preview containers with local host services;
  retain the existing PostgreSQL volume until data migration is confirmed.

## Acceptance evidence so far

- The Vocabulary browser suite passes 14/14 after nesting the page under System
  Settings, including the 320px viewport, group-action reachability, and
  horizontally scrollable term table checks. Together with the System Settings
  suite, 26/26 focused browser checks pass.
- The web production build passes after the responsive fix. The API and web
  production builds passed before the current Vocabulary menu relocation. The
  local PostgreSQL-backed API and Vite server respond, and the preview health
  endpoint responds.
- Focused System Settings and Vocabulary browser suites pass 27/27 after the
  menu relocation and Email settings panel update; the web production build
  passes. The local changelog migration for the Email panel update is applied.
- The full non-Postgres API batch previously passed 214 tests with two fixture
  failures that were fixed and verified individually; the full batch has not
  been rerun after those fixes.
- The 90–100% whole-project coverage goal is not yet measured or achieved.
