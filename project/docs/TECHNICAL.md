# Technical reference

**Status:** initial implementation reference, checked against source on 2026-12-05. Verify operational behavior against the deployed configuration before using this as a deployment runbook.

## System overview

Excel Translator is a browser application for translating supported workbook text. The web client is React with Vite and Mantine. The API is NestJS. PostgreSQL stores identities, settings, translation jobs, vocabulary, notifications, and changelog entries through Prisma. Workbook files are stored under the API's configured `DATA_DIR`. Ollama provides translation inference. An optional ibisOffice service provides browser workbook preview.

```mermaid
flowchart LR
  Browser[React/Vite browser client] -->|HTTP with JWT| API[NestJS API]
  API --> DB[(PostgreSQL / Prisma)]
  API --> Disk[(DATA_DIR workbook files)]
  API --> Extract[Workbook validation and text extraction]
  Extract --> Ollama[Ollama translation service]
  Ollama --> Writer[Workbook patching and output]
  Browser -. optional preview .-> Ibis[ibisOffice preview service]
  API --> Jobs[Job status and notifications]
```

## Repository map

| Path | Responsibility |
|---|---|
| `project/apps/web/src/features/` | Web feature modules: authentication, workspace, history, profile, vocabulary, changelog, and system settings |
| `project/apps/api/src/modules/` | NestJS modules for authentication, users, Bases, uploads, jobs, translation, extraction, settings, vocabulary, maintenance, notifications, and history surfaces |
| `project/apps/api/prisma/schema.prisma` | Relational data model |
| `project/apps/api/prisma/migrations/` | Ordered schema and seed/history migrations |
| `project/apps/api/test/modules/` | API tests grouped by the source module they exercise |
| `project/apps/api/test/support/` | Shared API test helpers and browser upload fixtures |
| `tests/e2e/features/` | Browser end-to-end tests organized by application feature |
| `project/docs-site/` | English/Japanese Docusaurus user and system documentation |
| `project/docs/` | Deployment, architecture, security, and migration references |

## Main modules

- **Authentication:** local credentials, JWT session validation, OIDC/Keycloak verification, installation bootstrap, and password recovery.
- **Admin users and Bases:** administrator-protected account and Base management.
- **File upload:** multipart/resumable upload sessions, admission limits, upload validation, and source artifact creation.
- **Job management:** persist job state, enforce ownership, run background processing, recover interrupted jobs, and expose status/history operations.
- **Text extraction and workbook OOXML:** validate workbook packages, extract translatable text, patch translations, and validate output.
- **Translation:** send bounded text batches to the configured Ollama model and validate returned translations.
- **Vocabulary:** read rules by role and edit checks by role/Base.
- **Application settings:** persist administrator configuration for authentication, file processing, and related runtime settings.
- **Product surfaces:** history queries and API surfaces used by the web application.
- **Notifications and changelog:** user-visible job events and release/update timeline.

## Data and ownership

`TranslationJob` links a job to `ownerId`, records submitted filename, size, MIME type, source and output paths, status, selected languages/sheets, usage estimates, and timestamps. `UploadSession` stores the owner and client intent ID, declared bytes, ordered chunk hashes, acknowledged progress, reservation state, expiration, and a stable completion identifier. Session records do not store workbook bytes or expose filesystem paths through their API response. A session is not itself a completed translation job.

Current storage uses server-generated identifiers under `DATA_DIR`; submitted names are untrusted display metadata and never choose a storage path. History, preview, download, and delete operations must retain owner checks, including for administrators. Deletion records artifact paths durably before removing the job, then attempts cleanup. A bounded background worker retries pending cleanup and leaves paths outside the current generated storage layout for operator review. Database and API guards reject deletion while a job is processing. This recovery path is implemented but its failure and concurrency tests are deferred. Keep database and storage backup/retention plans coordinated.

See [ARTIFACT-CLEANUP.md](ARTIFACT-CLEANUP.md) for queue behavior and operator recovery boundaries.

The bilingual Docusaurus reference includes the [database architecture, ERD, and table designs](../docs-site/docs/reference/database-design.mdx) and the [software and infrastructure bill of materials](../docs-site/docs/reference/bill-of-materials.mdx). It distinguishes database constraints from application behavior and direct dependencies from a complete SBOM.

New resumable upload sessions record the uploader's username/GID and Base ID/code at session creation and copy that snapshot into the completed job. Legacy multipart reception records the same snapshot before receiving bytes. Existing sessions and jobs retain null snapshot fields, meaning historical values are unknown. The snapshot is metadata, not an authorization key; access continues to use the current owner ID. New resumable and legacy uploads also record a server-computed SHA-256 of the source file using streaming I/O; older jobs retain an unknown digest. Database triggers reject changes to captured snapshots, source hashes and stored artifact names, while leaving unknown historical values available for an evidence-based backfill. Translation processing checks a recorded digest before using the source bytes; downloads do not yet recheck it, and jobs without a recorded digest retain legacy behavior. New jobs store original and translated download names using a sanitized stem, UTC upload timestamp, job ID and artifact role; old jobs without stored names use a generated fallback, with job creation time if no snapshot exists. A documented retention lifecycle remains open. These changes have been built but await the deferred database, integrity, download, and recovery checks.

### Upload and artifact safety

- Authenticate before accepting upload bytes and enforce configured size and admission limits before expensive workbook work.
- Validate workbook/archive structure and reject invalid packages before creating a translated output.
- Use generated identifiers for directories and artifact names; do not trust path-like submitted filenames.
- Stream authorized previews/downloads from private storage and check the current job owner for each request.
- Keep session reservation capacity until cleanup confirms temporary bytes are gone. A cleanup failure can leave reservation accounting in place for operator review.
- Do not automatically retry a legacy multipart request after an unknown completion response; inspect history first to avoid duplicate jobs.

The upload and processing safety audit remains incomplete. Authenticated upload sessions support chunk reception, completion, cancellation, and browser retention/recovery, but end-to-end replay and failure scenarios still have separate verification gates. Broad memory and resource bounds plus the 200 MiB processing/preview ceiling are also open. See `tasks/todo-v10.md` and `project/docs/v6-upload-safety.md` for scope and evidence. These notes describe current controls and known limits; they do not certify the full pipeline.

The owner-scoped job detail/list API exposes an `uploadMetadata` object with the captured timestamp, username, GID, Base ID/code, source SHA-256 and stored artifact names. A null capture timestamp means the identity snapshot is unknown; when a timestamp exists, null GID or Base fields mean the account had no such value at capture. A null hash or artifact name means that value was not recorded. These fields must not be interpreted as current identity data. Filesystem paths are not included. The history page does not yet display these fields.

## Authorization baseline

Access levels uses the shared web locale provider for English, Japanese, and
Chinese. Display labels and checkbox accessible names are translated; stored
role/capability keys, the policy version, and scope checks are unchanged.
Language switches retain unsaved permissions. Checkboxes and Base sharing
cannot change while a save is pending; version conflicts preserve local edits
and instruct the administrator to reload before retrying.

## Session revocation

New application tokens include a unique identifier so separate sign-ins do not
share a token even when issued in the same second. Authenticated sign-out
persists a SHA-256 digest of the current bearer token; REST, GraphQL and OIDC
token exchange reject a revoked token. No raw bearer token is stored. Revocation
survives API restarts and does not change the account-wide session version.
Expired digests are removed on later sign-outs; a legacy token without an
expiration keeps its digest indefinitely. Identical copies of an older token
are indistinguishable and are revoked together.

The browser clears its local token even when server revocation fails and warns
the user. Requests already in flight may finish, and signing out of the
application does not revoke a separate identity-provider SSO session.

## Native development routes

The root `npm run dev` supervises native PostgreSQL, Nest API watch mode,
Vite, and the ibisOffice static server. It waits for the database and applies
migrations before starting the applications. `npm run docs:dev` builds and
serves the English/Japanese site separately. Runtime binaries and state are
gitignored under `.local`; the migrated Docker database volume is retained.
A second startup against the running cluster is rejected without stopping it.
Shutdown checks the owned PostgreSQL process ID before calling `pg_ctl stop`.

Vite exposes `/excel-convert/`, `/api/`, `/preview/`, and
`/excel-convert-docs/` on one loopback origin. `/api` is rewritten to the
configured API `BASE_PATH`, while the preview server accepts `/preview/`
and serves WebAssembly with its proper MIME type. The docs return link is
same-origin. Future hosting must preserve the prefixes and API streaming;
there is no production Traefik deployment or sample upstream in this update.

See [ACCESS-CONTROL.md](ACCESS-CONTROL.md) for the default role matrix and scope rules. `AccessPolicy` persists the role-to-capability matrix, policy version, and cross-Base vocabulary sharing flag. Administrators edit it in System Settings; updates use optimistic version checks and create management-audit records. The effective policy gates REST and GraphQL capabilities and drives frontend navigation/action availability. Administrator user/Base and system-settings capabilities remain required. Job ownership and vocabulary owner/Base rules still apply independently of role capability. Protected operations fail closed if the policy table or row is missing; check migrations for a new installation and restore the saved policy from backup for an existing installation.

Focused API and UI policy checks pass, but not every protected route and persisted-policy scenario has been exercised with live accounts for all three roles. Treat the default table as expected behavior, not evidence of a complete authorization certification.

## Translation lifecycle

Workspace and History set translated browser download names to the submitted
workbook stem plus `-translated.xlsx` (English/Chinese UI) or `-翻訳済み.xlsx`
(Japanese UI), without timestamps or job IDs. The UI language selects the suffix,
not the translation target. Original downloads retain the server filename;
stored artifact names and upload metadata remain immutable.

```mermaid
sequenceDiagram
  actor User
  participant Web
  participant API
  participant DB as PostgreSQL
  participant FS as DATA_DIR
  participant Model as Ollama
  User->>Web: Select XLSX workbook
  Web->>API: Create authenticated upload session
  API->>API: Check owner, declared size, and current limit
  API->>DB: Reserve upload intent and capacity
  loop Each chunk
    Web->>API: Send chunk with index and hash
    API->>FS: Append and sync chunk to private session spool
    API->>DB: Acknowledge chunk progress
  end
  API->>API: Validate completed workbook package
  API->>API: Mark session finalizing and promote source to generated job path
  API->>DB: Create owner-scoped pending job and complete session
  API->>FS: Remove session spool after successful publication
  Web->>API: Save selected sheets, languages, and vocabulary
  Web->>API: Start translation
  API->>FS: Extract selected translatable text
  API->>Model: Send translation batches
  Model-->>API: Return translated text
  API->>FS: Patch and validate translated workbook
  API->>DB: Persist status, timestamps, and estimates
  Web->>API: Poll upload or job status
  API-->>Web: Return owner-scoped progress and result
```

The translation writer preserves formula expressions and requests automatic full calculation when the translated workbook opens. It refreshes the cached result of formulas that are a single direct reference (`=M3`, `=Sheet!A1`, quoted/absolute forms, and chains of them) to translated text in selected sheets; other formulas are not evaluated and rely on Excel's recalculation. Rich-text runs emptied by translation are removed because Excel treats empty `<t>` runs as corrupt and prompts for repair. DrawingML text bodies on selected worksheets get all three Text Box options: shape auto-fit (`spAutoFit`), text overflow, and wrap text in shape (`wrap="square"`). Because Excel does not auto-fit on open, ungrouped, unrotated, horizontal shapes that were translated or previously unwrapped are grown to an estimated wrapped-text height, with the bottom anchor adjusted using worksheet row heights. Grouped shapes keep their size. The output validator allows only that height growth. See the bilingual [translated workbook guide](../docs-site/docs/user-guide/workbook-output.mdx).

## Runtime configuration

Runtime settings are split between root/API environment variables and administrator-managed database settings. Review `.env.example`, `project/apps/api/.env.example`, `project/apps/web/.env.example`, and [DEPLOYMENT.md](DEPLOYMENT.md) for the current names and examples. Important service dependencies include PostgreSQL, Ollama, and optionally ibisOffice. The API uses `DATABASE_URL`, `DATA_DIR`, JWT/OIDC configuration, and the Ollama URL/model. The browser uses the Vite API/base-path settings. Never commit production credentials or expose workbook storage through a public static route.

## Database and startup

Prisma migrations are in `project/apps/api/prisma/migrations/`; deploy them with the API's `db:deploy` script before serving traffic. First installation on an empty database creates the first administrator through the installer secret flow; see the bilingual [getting started guide](../docs-site/docs/getting-started.mdx). Existing users skip this flow.

## Failure handling and recovery boundaries

An upload rejection should leave the user with a validation or size error before translation starts. For an interrupted session, inspect its authenticated status and API logs; cancellation and cleanup are bounded, and reservation bytes remain charged when the service cannot confirm safe cleanup. Do not remove a session directory or adjust the reservation row manually. For missing artifacts, confirm the owner, job status, and storage health. Preserve the source, output, Excel version, and repair log for workbook-compatibility reports.

The legacy multipart endpoint can create a job for each accepted request and is not safe to retry automatically when the client does not know whether the server completed it. Check Translation History before submitting again. The complete exactly-once completion and browser recovery path remain open; do not describe chunk reception as a fully resumable end-to-end workflow.

## Verification and documentation boundaries

The Docusaurus site is built with `npm run docs:build`, type-checked with `npm run docs:typecheck`, and serves English and Japanese locales. Excel open/save compatibility, first-open shape sizing, exhaustive authorization route/persistence verification, upload lifecycle safety and recovery scenarios, annotated screenshots, and the agreed coverage goal remain open in `tasks/todo-v10.md` and `tasks/todo-v9.md`. This document describes current source and recorded verification; it is not a security certification or deployment runbook.
