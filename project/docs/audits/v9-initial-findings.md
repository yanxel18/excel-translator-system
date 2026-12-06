# Version 9 initial audit register

**Status:** initial, partial audit. Checked 2026-12-05. This is not a complete
security assessment or a production-readiness certification.

## Confirmed observations

| ID | Severity | Area | Evidence | Action/status |
|---|---|---|---|---|
| V9-ACL-01 | Medium | Access clarity | User detail originally exposed role names without an inspectable capability matrix. | Editable role policies and an Access levels panel are implemented. Exhaustive route and persistence checks remain open. |
| V9-ACL-02 | Medium | Vocabulary scope | Vocabulary sharing originally had no Base-scoping switch. | The sharing switch and Base-scoped source rules are implemented; cross-Base and unassigned-account verification remains open. |
| V10-ACL-01 | High | Translation permissions | The legacy text-extraction endpoint checked authentication but not `createJobs`; job start and retry checked only `jobs`. | Guards were added and Workspace actions updated. Allowed/denied API and UI retests remain open. |
| V10-ACL-02 | High | Vocabulary isolation | With no assigned Base, the scoped query used an invalid UUID value and moderator edits compared two null Base IDs as equal. | Source now scopes unassigned users to their own groups when sharing is off and limits unassigned moderator edits to their own groups. Database and authorization retests remain open. |
| V10-ACL-03 | Medium | GraphQL policy dependency | Protected GraphQL resolver methods previously fell back to unguarded operations if their policy dependency was absent. | Removed the fallback; dependency and allow/deny retests remain open. |
| V10-ACL-04 | High | Missing policy | A missing policy row or table could restore default capabilities even if a previously configured policy was more restrictive. | Both missing rows and missing tables now fail closed with a service-unavailable error. Unit and HTTP checks cover the missing-table path; a disposable PostgreSQL test confirms that restoring a restrictive saved policy retains its restrictions. |
| V10-AUTH-01 | High | Sign-out | Sign-out previously cleared browser storage without revoking the API token. | Authenticated sign-out now persists a token digest, rejects it in REST/GraphQL and provider exchange, and preserves independently issued sessions. Disposable PostgreSQL and API-restart tests verify persistence; browser checks cover failure warnings. Provider SSO remains a separate session. |
| V10-VOC-01 | Medium | Shared vocabulary | The Vocabulary list could expose a shared group, but job configuration and processing required the group owner to be the job owner. | Job selection, start, and processing now use the same visibility rules. Functional and policy-change retests remain open. |
| V10-VOC-02 | Medium | Legacy vocabulary | PostgreSQL excluded owners without a saved role from moderator reads, while configured legacy administrators could be mistaken for general users. | Moderator lists and translation selection include eligible legacy groups while protecting configured administrators. Disposable PostgreSQL and HTTP tests cover sharing, administrator ownership, Base changes, and API restart. |
| V9-FILE-01 | Medium | Upload metadata | Job/session metadata includes owner, submitted name, file size, MIME and paths, but no upload-time Base/GID snapshot or artifact checksum/name fields. | Documented current schema. Planned migration and storage standard remain open. |
| V10-FILE-02 | High | Artifact deletion | The previous deletion path removed the job row before unlinking files and suppressed errors, leaving no durable cleanup record on failure. | A database-triggered cleanup receipt and bounded retry worker are implemented; active-job deletion is blocked in the database. Paths outside the current generated storage layout are retained for operator review. Failure, race, restart, and legacy-path retests remain open. |
| V9-DOC-01 | High | Documentation dependencies | `npm audit` for the new Docusaurus 3.10.2 site reports 24 findings: 17 critical, 2 high, 5 moderate, primarily in Docusaurus' dependency tree (`tinypool`, `serialize-javascript`, `websocket-driver`, and related packages). `npm audit fix --dry-run` found no safe semver-level update; `--force` proposes a Docusaurus downgrade to 3.7.0. | Do not run the development server on a public interface. Keep the site local/private while evaluating upstream releases or tested package overrides. Recheck audit before distribution. |
| V9-QA-01 | Medium | Browser regression baseline | The broad frontend run had failing scenarios in sign-in, user management, and Profile. | Resolved for this suite: 14/14 passed after updating permission mocks and expectations to current behavior. The full browser suite and live-account checks remain open. |

## Audit scope still outstanding

- Enumerate all API controllers, guards, service queries, mutations, and data
  ownership checks; verify allow and deny paths per role.
- Review authentication bootstrap, password recovery, OIDC, SMTP credential
  encryption, CORS, sessions, and last-administrator behavior.
- Review upload parsing, OOXML/archive expansion, file path safety, storage
  permissions, downloads, preview, cleanup, retention, and recovery.
- Review logging and secrets, database migrations and recovery, dependency
  health for API/web/docs, accessibility, and service exposure.
- Record each finding with reproduction evidence, severity, remediation, owner,
  and retest result. The full audit remains open until all high and critical
  findings are fixed or explicitly accepted with evidence.

## Dependency evidence

The audit count is specific to `project/docs-site/package-lock.json` at the
time of checking. Docusaurus' official installation guide currently recommends
Node 20+ and the stable 3.10.2 release; it also notes that its install can report
npm audit warnings. This does not make high/critical advisories safe by itself.

- [Docusaurus installation guide](https://docusaurus.io/docs/installation)
- [npm advisory: serialize-javascript RCE](https://github.com/advisories/GHSA-5c6j-r48x-rmvq)
- [npm advisory: tinypool prototype pollution/RCE](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3)
- [npm advisory: websocket-driver denial of service](https://github.com/advisories/GHSA-c4gv-fww2-jp3r)
