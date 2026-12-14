# Excel Translator

Excel Translator translates `.xlsx` workbooks with Ollama. The React/Vite frontend talks to a NestJS API. PostgreSQL and Prisma store users, jobs, history, notifications and settings; workbook files are stored on disk. Progress is polled. The native ibisOffice service provides browser preview.

## Requirements

Local development requires Node.js 22+, npm, PostgreSQL, the pinned ibisOffice Web assets, and a reachable Ollama server. Pull the configured model, for example `ollama pull gemma4:latest`. Docker with Compose is needed only for the optional container deployment.

## Start the stack

For this checkout, use the native development commands below. Compose remains an optional deployment definition, not the development startup command. Do not run its API beside the native API against the same database.

## Native development

Run `npm run dev` from the repository root. It starts four host processes: PostgreSQL, the API in Nest watch mode, Vite, and the ibisOffice static preview. No Docker build or container is used. Run `npm run docs:dev` in a second terminal to build and serve both documentation languages.

Prerequisites:

- Install the API, web, and docs dependencies with `npm ci` in each package directory and at the root.
- Configure `project/apps/api/.env` from its example. Use a loopback `DATABASE_URL`, `API_BIND_HOST=127.0.0.1`, `BASE_PATH=/excel-convert`, and an Ollama URL reachable from the host (usually `http://127.0.0.1:11434`). Keep the existing database credentials and SMTP encryption key when migrating.
- Configure `project/apps/web/.env` with `VITE_API_URL=/api`, `VITE_PREVIEW_URL=/preview/`, and `VITE_BASE_PATH=/excel-convert/`. Vite proxies the API prefix to `/excel-convert` on port 3000, and preview to port 8081. `API_PROXY_TARGET`, `API_BASE_PATH`, and `PREVIEW_PROXY_TARGET` override those development upstreams.
- Install PostgreSQL 16 binaries under `.local\postgresql\pgsql\bin` and initialize `.local\postgres-data` using `initdb` with SCRAM authentication and the configured database user. Create the database named in `DATABASE_URL`. Alternatively set `PG_BIN` and `PG_DATA` to an existing native installation and cluster. Do not initialize over an existing cluster.
- Put the pinned ibisOffice 0.8.6 Web release in `.local\ibis` and copy `deployment\ibis-preview\bridge.html` into it. Retain `license.md` and notices. Download the release from its upstream GitHub release; verify SHA-256 `051760c71c5625efa67c4d4c63fef44c5f7b248d0cde2ebd6d819dccda87ae7d` before extracting. The current checkout has exported the existing pinned assets.

PostgreSQL Windows binaries are available from [EDB](https://www.enterprisedb.com/download-postgresql-binaries). The installed archive is PostgreSQL 16.16; its publisher checksum was verified before extraction. Runtime binaries, database files, backups, and preview assets live in gitignored `.local`; do not commit them.

| Local route | Purpose |
|---|---|
| `http://localhost:5173/excel-convert/` | Application |
| `http://localhost:5173/api/` | API browser prefix; upstream health is `http://localhost:3000/excel-convert` |
| `http://localhost:5173/preview/` | Native ibisOffice preview |
| `http://localhost:5173/excel-convert-docs/docs/` | English documentation |
| `http://localhost:5173/excel-convert-docs/ja/docs/` | Japanese documentation |

The root startup waits for PostgreSQL and applies migrations before starting the applications. Ctrl+C stops its processes; PostgreSQL uses a fast, transactional shutdown. Starting a second stack against the running cluster is rejected without stopping the first. Shutdown checks the database process identity before requesting a cluster stop. API and preview bind to loopback, and Vite uses a strict port instead of silently choosing another. `npm run dev:api`, `npm run dev:web`, and `npm run dev:preview` start individual application processes when PostgreSQL is already running.

For an existing Docker database, stop application writes, take a custom-format `pg_dump`, restore into a separate native cluster, and compare all table counts before switching ports. Preserve the old volume and a protected backup; workbook data under `DATA_DIR` must be backed up separately and is not copied by `pg_dump`. Never remove or rewrite legacy workbook paths merely to make the migration pass. Only stop the project containers after the restore is verified.

### Optional Compose deployment

Copy `.env.example` to `.env` in the repository root. Keep its defaults and set these example local values:

```dotenv
POSTGRES_DB=excel_translator
POSTGRES_USER=excel_translator
POSTGRES_PASSWORD=localdbpassword
JWT_SECRET=local-development-signing-secret-change-before-deployment
OLLAMA_URL=http://host.docker.internal:11434
OLLAMA_MODEL=gemma4:latest
VITE_API_URL=/api
VITE_BASE_PATH=/excel-convert/
WEB_ORIGIN=http://localhost:5173
```

Use unique secrets for deployment and a URL-safe database password. Ollama must be reachable from the API container; Vite URLs must be reachable from the browser.

For an OpenAI-compatible local translation service instead of Ollama, set `TRANSLATION_PROVIDER=openai`, `OPENAI_BASE_URL=http://host.docker.internal:8080/v1`, and `OPENAI_MODEL` to the ID reported by the server's `/v1/models` endpoint. The local Basalt server reports `qwen4-35b-a3b-nvfp4`. Set `AI_API_KEY` only when authentication is required. The server must accept connections from the API container; `localhost` inside a container is not the Docker host. If Basalt rejects `host.docker.internal` with HTTP 403, configure that host in Basalt's allowed-host settings or use its permitted Docker host IP; check the current address because it can change. Native development uses `OPENAI_BASE_URL=http://127.0.0.1:8080/v1` in `project/apps/api/.env`.

```sh
docker compose up --build -d                           # database, API, web
docker compose --profile preview up --build -d         # include preview
docker compose up -d postgres                          # database only
docker compose up --build -d translator-api            # API and database
docker compose up --build -d translator-web            # web and dependencies
docker compose --profile preview up --build -d ibis-preview # preview only
docker compose ps
docker compose logs -f translator-api
docker compose down
```

Open `http://localhost:5173/excel-convert/`. Docker-served browser API traffic uses the same-origin `/api/` proxy; direct API health checks remain available at `http://localhost:3000/excel-convert`. GraphQL is at `/excel-convert/graphql`, and optional preview is available at `http://localhost:8081/` locally or through `/preview/` in the app. The API waits for PostgreSQL and applies migrations before starting. The `postgres-data`, `api-data`, and `tailscale-state` named volumes persist database, workbook files, and the private Tailscale node identity; back them up together. `docker compose down` retains them.

Keep `BASE_PATH=/excel-convert` and `VITE_BASE_PATH=/excel-convert/` with the supplied nginx configuration and health check. Docker uses same-origin API and preview proxies so browser requests also work through private tailnet access. Vite settings are embedded at build time, so rebuild the web image after changing them. On a new database, complete First installation below to create an administrator.

Set `VITE_FOOTER_COMPANY` in `.env` to change the footer company name; its default is `Rimuru Company`. This is public browser-visible text, not a secret. Rebuild the web image after changing it.

Administrators can change the workbook upload limit (1–50 MB) and the maximum number of concurrent translations (1–5) under **System Settings → Files & processing**. The API enforces the upload setting below its fixed 50 MB memory-safety ceiling, and changing concurrency applies to new job admissions without stopping jobs already in progress.

### Private Tailscale access

The optional `tailscale` profile exposes the web app only inside your tailnet. Create an auth key in the Tailscale admin console and store it as `TS_AUTHKEY` in the root `.env` file (which is gitignored); do not commit or share the key. Ensure HTTPS certificates are enabled for your tailnet, then run:

```powershell
docker compose --profile tailscale up --build -d
docker compose exec tailscale tailscale serve --bg --https=443 http://127.0.0.1:80
docker compose exec tailscale tailscale serve status
```

Use the HTTPS URL printed by `tailscale serve status` from a device connected to the same tailnet. The profile also starts the optional ibisOffice preview; the browser needs WebGPU support. The profile does not use Funnel or publish a public Tailscale port. Local web/API ports bind to loopback; the named `tailscale-state` volume preserves the node identity across restarts.

If port 8081 is already in use, set `PREVIEW_PORT` to a free port in the root `.env` before starting the profile. The private `/preview/` route does not depend on that host port.

## Development and architecture

Follow the [backend guide](project/apps/api/README.md) and [frontend guide](project/apps/web/README.md) for local setup and sample environments. The API source and migrations are in `project/apps/api`, the UI is in `project/apps/web`, and the optional preview image is in `deployment/ibis-preview`.

See [deployment](project/docs/DEPLOYMENT.md) for Keycloak, preview, HTTPS and operations; [architecture](project/docs/ARCHITECTURE.md) and [requirements](project/REQUIREMENTS.md) provide further design context. Preview requires WebGPU and HTTPS or localhost. Review the bundled ibisOffice license and notices before deployment.

### Full documentation site

The bilingual Docusaurus documentation site is in `project/docs-site`. Start it locally with `npm run docs:dev`; this builds both locales and serves the static site at `http://127.0.0.1:3001/excel-convert-docs/`. Through the application dev server, use `http://127.0.0.1:5173/excel-convert-docs/docs/` or the Japanese `/excel-convert-docs/ja/docs/`. The legacy `/excel-converter-docs/` prefix is rewritten locally. The return link uses `/excel-convert/` on the same origin, so it works behind the application proxy without a deployment hostname. Build both locales with `npm run docs:build`; run `npm run docs:typecheck` for the site TypeScript check. Keep the documentation upstream private. No Traefik deployment or placeholder upstream is included; future hosting must preserve the documented subpaths.

### Translated download names

Workspace and Translation history download translated workbooks as
`{workbook}-translated.xlsx` in the English/Chinese UI or
`{workbook}-翻訳済み.xlsx` in the Japanese UI. The UI language selects the suffix;
timestamps and job IDs are omitted from translated browser downloads only.
Original downloads, stored artifact names, and upload metadata are unchanged.
With the native web server running and Node.js 22.18+ (built-in TypeScript
execution), run `npm --prefix project/apps/web run test:downloads` to check
localized names in both download entry points.

### Application branding

Set `VITE_SYSTEM_TITLE` in `project/apps/web/.env` before native startup (or the root `.env` for optional Compose deployment). The header, navigation and browser tab use this name. The default is Excel Translator.

New sign-ins record the authentication method in the application session. Local password changes require a local sign-in and local or hybrid authentication. After upgrading, sign in again to change your local password. Keycloak users should contact their administrator.
### First installation

Configure the database URL and JWT secret in `project/apps/api/.env`, keep local authentication enabled for initial setup, initialize the native cluster and database, and run `npm run dev`. The API applies Prisma migrations before it accepts requests.

Open the application and retrieve the installer secret on the API host (`$env:TEMP\translator-initial-secret` on Windows, `/tmp/translator-initial-secret` on Linux). Enter the secret, base acronym, GID, email, username, and password in the setup form. Sign in using the new administrator account. Restarting the API before setup rotates the secret. Completing setup consumes it. Existing databases with users skip setup.

On POSIX hosts the secret file is owner-only; on Windows, restrict access to the temporary directory using filesystem permissions. The API replaces an existing secret path without following links.

### Access levels and vocabulary

After an upgrade, the migration assigns the earliest existing account the administrator level and marks other accounts as general users. New accounts start as general users. Administrators can assign administrator, moderator, and general user levels from a user detail page. Moderators can manage vocabulary in their own Base and cannot see administrator-owned groups. General users can browse vocabulary read-only, and administrators can manage all groups. Vocabulary is grouped below System Settings in the application navigation.

Administrators configure per-operation role checkboxes and cross-Base vocabulary sharing in **System Settings → Access levels**. The API preserves owner/Base boundaries and required administrator recovery permissions. The entire panel follows English, Japanese, or Chinese, including the table, accessible labels, and save/conflict messages. See [the access reference](project/docs/ACCESS-CONTROL.md) for defaults and verification limits.

Administrators can configure SMTP under **System Settings → Email settings**. Password recovery uses one-time links that expire after 30 minutes. In OIDC-only mode, password recovery directs users to their administrator. Set `SMTP_ENCRYPTION_KEY` to a stable secret when possible; if omitted, the API derives the encryption key from `JWT_SECRET`. Keep the selected key unchanged while stored SMTP credentials are in use.
