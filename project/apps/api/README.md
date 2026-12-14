# Backend

The NestJS API authenticates users, manages translation jobs and exposes REST and GraphQL endpoints. Prisma stores metadata in PostgreSQL; workbook files live in `DATA_DIR`. The API sends extracted text to Ollama by default, or to an OpenAI-compatible local server, then patches the translated workbook. See `src/modules` and `prisma/schema.prisma` for implementation details.

## Local development

Use Node.js 22+, npm, PostgreSQL and Ollama. Follow the [root guide](../../../README.md) to initialize the native database and preview assets, configure the API and web environment files, and start Ollama with the configured model. Run `npm run dev` from the repository root to start the native development stack. To work on the API separately from this directory:

```sh
cp .env.example .env
npm ci
npm run prisma:generate
npm run db:deploy
npm run build
npm start
```

Example local `.env`; the database credentials must match the initialized database:

```dotenv
NODE_ENV=development
PORT=3000
MAX_CONCURRENT_TRANSLATIONS=5
BASE_PATH=/excel-convert
WEB_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://excel_translator:localdbpassword@localhost:5432/excel_translator?schema=public
DATA_DIR=./data
JWT_SECRET=local-development-signing-secret-change-before-deployment
LOCAL_AUTH_ENABLED=true
ADMIN_USERNAMES=
KEYCLOAK_ENABLED=false
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=gemma4:latest
```

These values are examples for local development, not deployment secrets. The API's `npm run dev` starts watch mode. The health endpoint is `http://localhost:3000/excel-convert` and GraphQL is at `/excel-convert/graphql`. On an empty database, use the one-time setup secret and the setup screen to create the first administrator; environment variables do not create an account on login. `ADMIN_USERNAMES` is an optional legacy-role fallback, not the initial password. See the [installation guide](../../docs/DEPLOYMENT.md#first-installation-and-account-access).

For Basalt or another OpenAI-compatible server, use `TRANSLATION_PROVIDER=openai`, `OPENAI_BASE_URL=http://127.0.0.1:8080/v1`, and the model ID returned by `/v1/models` as `OPENAI_MODEL` (locally `qwen4-35b-a3b-nvfp4`). `AI_API_KEY` is optional if the server accepts requests without one; if required, keep the key only in the ignored environment file. In Docker, use `http://host.docker.internal:8080/v1` instead of container-local `127.0.0.1` and ensure the server is reachable from the API container. If Basalt rejects that host name, allow it in Basalt or use the current permitted Docker host IP. Leave `TRANSLATION_PROVIDER` unset or set it to `ollama` to retain the original Ollama request format. Restart the API after changing these values.

## Workbook preview parser

The API uses SheetJS 0.20.3 from the vendor's official CDN tarball because the
public npm registry's `xlsx` package is outdated. The exact tarball URL is
declared in `package.json`; `package-lock.json` records its SHA-512 integrity
for reproducible installs. A clean install requires access to
`cdn.sheetjs.com`. See the [official Node.js installation guide](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/).
When updating this dependency, retain the lockfile integrity and run the
workbook preview and translation regression tests.

## Translation capacity

`MAX_CONCURRENT_TRANSLATIONS` is an integer from `1` to `5`; it defaults to `5`. The limit counts all `PROCESSING` translation jobs in the shared database, across owners. Starts and retries are admitted atomically; when full, the API rejects the request with HTTP `409` and a capacity message instead of queuing it.

Run exactly one API instance per database. Startup holds a PostgreSQL advisory lock; another API process using the same database exits with a clear error. If the lock connection is lost, the process exits to avoid continuing without the single-instance guard. Configure the limit before starting the API and restart it to apply changes. On restart, remaining `PROCESSING` jobs are marked `FAILED` with a retryable message. A cancellation keeps its slot until the worker has stopped; completion, failure and cancellation then release capacity.

Run focused tests with `npm run test:translation-concurrency`. The test suite uses a serialized in-memory database double. `npm run test:translation-concurrency:postgres` runs the real PostgreSQL checks; set `V3_TEST_DATABASE_URL` to a migrated, loopback-only disposable database named `v3_translation_concurrency_disposable`. The integration test refuses other hosts or database names.

## Maintenance schedule API

The API stores exactly one maintenance schedule in PostgreSQL. The initial
schedule is disabled and has no window. The existing global API base path
applies to both routes (for example, `/excel-convert`):

| Method and route | Permission | Result |
|---|---|---|
| `GET /admin/maintenance-schedule` | Administrator bearer token | Current full schedule; initially `{ "enabled": false, "startsAt": null, "endsAt": null }` |
| `PUT /admin/maintenance-schedule` | Administrator bearer token | Replaces the schedule and returns its saved values |
| `GET /maintenance-notice` | Any authenticated bearer token | `200` with `{ "active": true, "startsAt": "...", "endsAt": "..." }` while active, or `{ "active": false }` otherwise |

Send a complete schedule for every `PUT`, including when disabling it:

```json
{
  "enabled": true,
  "startsAt": "2026-11-15T17:00:00+09:00",
  "endsAt": "2026-11-15T18:00:00+09:00"
}
```

`startsAt` and `endsAt` must be valid RFC 3339 date-times with `Z` or a numeric
UTC offset, uppercase `T`, seconds from `00` through `59`, and at most
millisecond precision. Zone-less dates,
date-only strings, invalid calendar values, and the unknown-offset marker
`-00:00` are rejected with `400`. The end instant must be later than the start.
Accepted offsets are normalized to UTC and returned as ISO timestamps ending
in `Z`; the database stores absolute `TIMESTAMPTZ` instants, not the submitted
offset or a named time zone. Clients should label whichever time zone they
use when displaying a schedule; converting for display never changes the
stored schedule.

A notice is active exactly when it is enabled and `startsAt <= now < endsAt`.
Its start is inclusive and its end is exclusive. Disabled, future, expired,
and not-yet-configured schedules produce `{ "active": false }`; the public
route does not disclose their saved dates or enabled state. The API does not block
sign-in, uploads, translations, or other application access during a notice.
Schedule responses use `Cache-Control: no-store`; administrator changes are
recorded in the management audit log. Unauthenticated requests receive `401`,
non-administrators receive `403` on management routes, and invalid input
receives `400`.

Focused verification: `npm run test:maintenance`.

## Docker and operations

From the repository root, `docker compose up --build -d translator-api` starts the API and healthy PostgreSQL dependency. Migrations run before the API starts. Configure an Ollama address reachable from the container. Use `docker compose logs -f translator-api` for startup and migration output. Back up both named volumes because database records refer to workbook files. See the [deployment guide](../../docs/DEPLOYMENT.md) for authentication, preview and operations.

## Translation usage

Job history shows input text usage after extraction and output usage after a
successful translation. Counts are Unicode code points in extracted strings,
not cells: shared strings referenced more than once are counted once. Estimates
are the total UTF-8 bytes divided by four, rounded up; they are rough text
equivalents, not Ollama's actual prompt or completion token counts, and accuracy
varies by language and model. Vocabulary markers, prompt instructions, retries,
and protocol overhead are excluded. The profile dashboard sums measured
completed jobs owned by the signed-in user. Failed attempts are not included;
older jobs without measurements remain unavailable rather than being treated
as measured zero. Deleting a job removes it from the dashboard totals.
The dashboard chart groups completed jobs by their completion date in the
viewer’s local time over the last seven calendar days; its cards show all-time
totals. Days containing jobs without recorded usage are marked as incomplete.
