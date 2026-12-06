# Production deployment

## Native development and future subpath hosting

This checkout's development command is `npm run dev`, not Compose. It runs a
native PostgreSQL cluster, API watch mode, Vite, and ibisOffice. Run
`npm run docs:dev` separately. See the root README for local runtime paths,
initialization, protected backups, and migration from the retained Docker volume.
The Compose instructions below describe an optional deployment, not a command
to run alongside the native stack.

The browser-facing subpaths are `/excel-convert/` (app), `/api/` (API),
`/preview/` (ibisOffice), and `/excel-convert-docs/` (documentation).
Vite rewrites `/api` to the API's `BASE_PATH`, default `/excel-convert`,
and forwards preview/docs without stripping their prefixes. The native API
health endpoint is `http://127.0.0.1:3000/excel-convert`. The docs return link
uses `/excel-convert/` on the same origin; `EXCEL_TRANSLATOR_APP_URL` overrides
it when serving docs separately.

For future hosting, preserve these path transformations, upload streaming,
Authorization headers, and Content-Disposition. Serve static app/docs assets
under their build-time prefixes and allow SPA history fallback for the app,
not for missing API or documentation assets. Bind upstreams privately and use
the authenticated tailnet entry point. No Traefik configuration, public route,
or production deployment is created here.

## Requirements

- Docker Engine with the Compose plugin.
- A reachable Ollama instance with the configured model available.
- Node.js 22 or newer only when running the build or test scripts outside Docker.

## Start the services

1. Copy the repository root `.env.example` to `.env`.
2. Set unique, long values for `POSTGRES_PASSWORD`, `JWT_SECRET`, and `SMTP_ENCRYPTION_KEY`. Use a URL-safe value for `POSTGRES_PASSWORD` because Compose inserts it into both the PostgreSQL setting and the connection URL; `openssl rand -hex 32` produces a suitable database password. Create the first account through the setup screen rather than configuring an account password in environment variables.
3. Set `WEB_ORIGIN` and `VITE_API_URL` to the origins used by the browser. `WEB_ORIGIN` may contain comma-separated allowed frontend origins; `VITE_API_URL` includes the API base path. Set `PASSWORD_RESET_ORIGIN` to one browser-reachable origin for email links when the first `WEB_ORIGIN` is not the intended address. It must be a single origin without a path; the API adds `BASE_PATH`. Use HTTPS for non-loopback hosts; HTTP is allowed only for `localhost`, `127.0.0.1`, and `[::1]`. An invalid origin prevents reset email delivery and is logged by the API without revealing account eligibility to the requester.
   Set `VITE_SYSTEM_TITLE` consistently for the API and web application so password-reset emails and the interface use the same title. The supplied Compose configuration passes the root value to both.
4. Set `OLLAMA_URL` to the address reachable from the API container. When Ollama runs on the Docker host, the default `host.docker.internal` address is configured.
5. Start the services with `docker compose up --build -d`.

The frontend is served at `/excel-convert/`, the API health endpoint is `/excel-convert`, and the GraphQL endpoint is `/excel-convert/graphql`. PostgreSQL migrations are applied by the API container before it starts. PostgreSQL data and uploaded workbooks persist in named Docker volumes. An empty database requires the one-time setup flow described below; login does not create an account.

The frontend base path and API base path are configured separately using `VITE_BASE_PATH` and `BASE_PATH`; keep both set to `/excel-convert` for the supplied nginx configuration and health check. If the service is exposed through a TLS reverse proxy, forward the `/excel-convert` path and set `WEB_ORIGIN` and `VITE_API_URL` to the public HTTPS addresses.

**Migration encoding correction (2026-11-12):** Six historical changelog migrations had a UTF-8 byte-order marker removed because PostgreSQL rejected it during a fresh deployment. Their SQL and published entries are unchanged, but databases that applied the original files retain the old checksums. In a disposable PostgreSQL 16 rehearsal, Prisma 7.10.1 `migrate status` and `migrate deploy` succeeded with an old stored checksum; `migrate dev` was not tested. Review migration history and back up the database before development migration operations; do not manually rewrite `_prisma_migrations` to silence a mismatch.

## Migration and recovery checks

The API container applies pending Prisma migrations before serving requests. Back up `postgres-data` and `api-data` together before upgrading, then inspect `docker compose logs --no-color translator-api` for migration and startup results. The Version 2 branding/footer migration only inserts its stable Changelog entry; the public `/excel-convert/system/info` endpoint returns the current Asia/Tokyo calendar year with `Cache-Control: public, max-age=300`. The footer refreshes on that cache interval, so a displayed year may remain cached for up to five minutes after Tokyo midnight.

If a migration fails, keep the database and logs intact, confirm the migration status with the database operator, and use a reviewed forward migration or restore the paired volume backup if recovery requires rollback. Do not use `prisma migrate dev` or `migrate reset` against production, delete application data, or edit `_prisma_migrations` to make a failed deployment appear successful. After recovery, redeploy the reviewed image and verify API readiness, the system-info response, and an authenticated workbook workflow before returning traffic.

Session revocations are stored in the database. Restoring an older backup can
remove later revocations and make still-valid signed-out tokens usable again.
Before returning traffic, rotate the application JWT signing secret and revoke
affected identity-provider sessions at the provider. This signs out application
sessions. If SMTP credential encryption used the old `JWT_SECRET` as its
fallback key, preserve that old value as `SMTP_ENCRYPTION_KEY` before rotating
the JWT secret, or re-enter the SMTP password after rotation. Store both
secrets securely; never put them in the backup notes.

## Translation concurrency and recovery

Set `MAX_CONCURRENT_TRANSLATIONS` to an integer from `1` to `5` (default `5`). It is validated at API startup. Starts and retries share one global limit across owners; when at capacity, the API returns HTTP `409` rather than queueing work. Change the setting in the deployment environment and restart the API to apply it.

Run only one API instance against a database. The API holds a PostgreSQL advisory lock for its lifetime and refuses startup if another instance already holds it; a lost lock connection terminates the process. Do not scale `translator-api` beyond one replica or run a second API process against the same database. The Compose file defines one API container.

After startup has acquired the singleton lock, persisted `PROCESSING` jobs are marked `FAILED` with a message that permits retry; this recovers jobs interrupted by a process or host restart without permanently consuming a slot. A running cancellation continues to occupy capacity until the worker stops. Completion, failure, and settled cancellation release capacity. Check the API logs for the startup lock failure or interrupted-job messages. A start/retry rejected at capacity should be retried after a slot becomes available.

## Keycloak OIDC

Assign administrator roles in the application. For legacy accounts with no saved access level, `ADMIN_USERNAMES` may contain a comma-separated list of administrator usernames; a saved role takes precedence. The API also uses the configured names when protecting recoverable sign-in paths. An account with the system-settings capability can configure Keycloak in System Settings; the settings are stored in PostgreSQL and take effect for new sign-ins. The public login page receives only the enablement, server URL, realm, and client ID. `KEYCLOAK_*` environment values provide the initial/default config when no settings have been saved.

The browser client must be a public Keycloak client with Standard Flow enabled, PKCE using S256, the app URL in its valid redirect URIs, and the app origin in Web Origins. The Keycloak token is verified by the API and exchanged for an application JWT; the browser adapter keeps Keycloak tokens in memory. Existing local accounts are not automatically merged with Keycloak identities. Authentication mode is stored in PostgreSQL: LOCAL disables provider sign-in, OIDC uses Keycloak, and HYBRID keeps both methods available. Remote Keycloak and issuer URLs must use HTTPS; HTTP is accepted only for loopback development.

If a provider configuration locks out administrators, first take a database backup, then have an operator with direct database access switch the persisted setting to LOCAL:

```sql
INSERT INTO "OidcSettings" ("id", "mode", "enabled", "updatedAt")
VALUES ('default', 'LOCAL', false, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE
SET "mode" = 'LOCAL', "enabled" = false, "updatedAt" = CURRENT_TIMESTAMP;
```

Local sign-in also requires `LOCAL_AUTH_ENABLED=true` and an enabled local-password account with an administrator role, or a legacy account without a saved role whose username appears in `ADMIN_USERNAMES`. If either prerequisite is absent, restore a usable local administrator through the approved operator process before switching modes; never put passwords in SQL or logs. Once access is restored, correct the provider configuration and select the intended mode through the administrator settings API.

## Workbook upload ingress

The supplied web nginx accepts multipart requests up to 201 MiB at `/api/upload`,
allowing a 200 MiB workbook plus multipart overhead. The API enforces the
administrator's 1-200 MB file setting. Existing 50 MB settings are raised to
200 MB; other administrator choices are preserved. Other API routes retain nginx's default 1 MiB request
limit. Any additional reverse proxy must allow at least the same upload envelope
on this route. Tailscale Serve uses the same nginx route privately.

Large workbooks can consume substantial API and browser memory. The existing
250 MiB uncompressed archive limit and other ZIP defenses remain in effect.
Browser preview depends on the device and WebGPU; a 200 MiB preview has not
been certified on all devices.

The saved candidate accepts authenticated raw chunk `PUT` requests at
`/api/upload-sessions/:id/chunks/:index`. Send `application/octet-stream` with
one exact 1 MiB chunk, except for the exact shorter final chunk. The dedicated
nginx location has a 1 MiB body limit and `proxy_request_buffering off`; an
additional proxy must preserve streaming and early responses so authentication
and `UPLOAD_BUSY` admission rejection are not delayed until a full body is
buffered. Do not send multipart data or broaden unrelated JSON body limits.
Its intended acknowledgment follows synchronized private spool data and a
PostgreSQL progress commit, but the remaining review gates prevent certification.
The current candidate also requires Content-Length; accepting valid exact-length
transfer-encoded bodies is pending. It does not retain browser files,
automatically resume transfers, or finalize a job.

The planned 200 MB ceiling is not enabled yet. See the
[V6 upload safety strategy](v6-upload-safety.md) for the remaining storage,
processing and preview safeguards. Rebuild the web image after changing nginx.
The isolated proxy check uses existing built web/API images and no live database:

```powershell
$env:UPLOAD_PROXY_DOCKER_TEST = "1"
node --test project\apps\api\test\upload-proxy.test.cjs
```

## ibisOffice preview

The optional `ibis-preview` Compose service serves the pinned, unmodified ibisOffice browser release. Start it with `docker compose --profile preview up --build -d`; it is available at `http://localhost:8081`. The Docker web build uses the same-origin `/preview/` proxy, including over Tailscale HTTPS; for other web builds, set `VITE_PREVIEW_URL` to a browser-reachable absolute URL or same-origin path and rebuild. History preview embeds `bridge.html` from that service with the full ibisOffice spreadsheet interface in read-only mode. The application fetches workbook bytes through its authenticated owner-scoped endpoint and transfers them to the iframe with exact origin/window checks; bearer credentials are never sent to the preview service. The existing bounded cell table remains below the iframe as a fallback. A current WebGPU-capable browser and HTTPS (or localhost during development) are required. If the optional service is stopped, the dialog reports that it is unavailable.

The preview Dockerfile downloads and checksum-verifies the pinned prebuilt Web bundle, including Wasm and assets. Cloning the Rust repository and copying the source tree into nginx does not compile a runnable browser bundle. The small local `bridge.html` adapter feeds the transferred bytes to the upstream open flow without changing the upstream Web files.

The container retains the upstream `license.md` and notice assets. ibisOffice is dual-licensed under AGPL-3.0-only and a commercial license. Review the upstream license terms for the deployment model before distributing or offering the preview service.

## Operations

- Back up the `postgres-data` and `api-data` volumes together. The database references workbook paths under `DATA_DIR`.
- To update the application, pull the reviewed source revision and run `docker compose up --build -d`.
- API and web build contexts exclude local environment files. The API runtime image also excludes its test directory; run API tests from the source checkout.
- Inspect startup and migration output with `docker compose logs -f translator-api`.
- The API container health check reports readiness at `/excel-convert`; the frontend serves the same application beneath `/excel-convert/`.
- Do not use the example passwords or JWT secret in a deployed environment. Disable local authentication when the configured OIDC provider is ready and set its issuer, client ID, and required group.

## First installation and account access

A new empty database runs migrations automatically when `translator-api` starts. The API generates a one-time installer secret and writes it to `/tmp/translator-initial-secret` inside the API container with owner-only permissions. It atomically replaces an existing secret path without following links. Retrieve it from the Docker host with `docker compose exec translator-api cat /tmp/translator-initial-secret`, then enter it in the web setup screen to create the first Base and administrator. Completing setup consumes the secret. Restarting the API before setup rotates it. Existing databases containing users skip the first-install screen.

The upgrade migration promotes the earliest existing account to administrator and assigns general access to other accounts. New accounts default to general access. Administrators assign roles from the user detail screen. The API permits moderators to change vocabulary only within their Base and excludes administrator-owned groups from their view; general users have read-only vocabulary access.

Administrators can configure SMTP host, port, transport security, sender details, and localized reset templates under **System Settings → Email settings**. Reset links expire after 30 minutes and are usable once. In OIDC-only mode, password change and recovery direct users to their administrator; Hybrid mode only resets users who have a local password. Set a stable `SMTP_ENCRYPTION_KEY` in the API environment to encrypt the stored SMTP password independently of JWT key rotation. If omitted, the API uses `JWT_SECRET`, which must then remain stable while SMTP credentials are stored.

Administrators configure the role permission matrix and cross-Base vocabulary
sharing in Access levels. The API preserves owner/Base boundaries and required
administrator recovery capabilities. The panel's labels, descriptions, controls,
and known status/errors follow English, Japanese, or Chinese.

## Docusaurus subpath hosting

The documentation build uses `/excel-convert-docs/` as its canonical base URL.
Route that prefix to the Docusaurus static server without stripping the prefix;
the generated HTML, scripts, styles, localized routes, and Mermaid assets all
include it. The former `/excel-converter-docs/` prefix is a compatibility
rewrite to the canonical path in development. No placeholder Traefik upstream
is supplied. Keep the documentation upstream private and expose it through the
same authenticated/private entry point as the application.

For local development, `vite.config.ts` proxies `/excel-convert-docs/` to the
native Docusaurus service and rewrites requests under the compatibility prefix
to the canonical prefix. The app menu links directly to the English or Japanese
guide under `/excel-convert-docs/`.
