# Security review

**Review date:** 2026-12-05

**Scope:** Defensive, code-only review of authentication/session behavior, route authorization and ownership, workbook uploads and lifecycle, archive/XML parsing, storage, dependencies, and operational recovery. No exploit code or external targets were used.

## Confirmed findings requiring remediation

None of the five code-level findings below remains open. The unverified risks
and dependency advisories listed later still require separate assessment.

## Findings resolved during PR self-review

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | [authentication.service.ts](project/apps/api/src/modules/authentication/authentication.service.ts) | 23–32; 168–177 | Reset links previously allowed plaintext HTTP on non-loopback hosts. Recovery now rejects those origins without generating a reset token; regression tests cover HTTPS, loopback and remote HTTP. | 9/10 |
| 2 | 🟡 MEDIUM | [authentication.controller.ts](project/apps/api/src/modules/authentication/authentication.controller.ts), [ModernApp.tsx](project/apps/web/src/ModernApp.tsx) | 123–130; 341–380 | Sign-out previously left the API token usable. It now revokes the current token on the server and warns when revocation cannot be confirmed; independently issued sessions remain active. | 9/10 |
| 3 | 🟡 MEDIUM | [access-policy.service.ts](project/apps/api/src/modules/access-control/access-policy.service.ts), [vocabulary.service.ts](project/apps/api/src/modules/vocabulary/vocabulary.service.ts) | 54–61; 87–103 | A missing policy table previously restored default permissions. Missing tables and rows now fail closed; unit, HTTP and disposable PostgreSQL checks cover failure and restoration. | 10/10 |
| 4 | 🟡 MEDIUM | [API .dockerignore](project/apps/api/.dockerignore), [web .dockerignore](project/apps/web/.dockerignore) | 7–8; 8–9 | Local environment files could enter container build contexts and expose credentials through an image or build cache. Both contexts now exclude environment files. | 10/10 |
| 5 | 🟡 MEDIUM | [installation.service.ts](project/apps/api/src/modules/authentication/installation.service.ts) | 19–32 | First-time setup could overwrite a pre-existing linked file and retain its permissions when writing the secret. Setup now creates a private file and atomically replaces the path. | 10/10 |

An existing local API image was confirmed to contain an environment file; its
contents were not inspected. Do not share that image. If it was ever published
or otherwise exposed, rotate the affected credentials and remove the exposed
copy through the normal incident process. Rebuilding does not remove old images
or build caches.

## Unverified risks and limits

- Filesystem permission safety for persisted workbooks depends on the host's ACLs, umask, and configured data directory; the review did not verify the runtime deployment.
- The API now pins SheetJS 0.20.3 from the vendor's official CDN tarball because the public npm registry's `xlsx` package is outdated; the lockfile records SHA-512 integrity and the workbook preview regression test covers Unicode values across multiple sheets. `npm audit --omit=dev` no longer reports `xlsx`, but still reports 20 advisories (one critical, 12 high and seven moderate) as of 2026-12-06. Their reachability and exploitability remain untriaged. The full container dependency graph and web advisories also require a fresh audit.
- The existing audit register reports Docusaurus dependency findings, including critical/high items. They were not revalidated against the current lockfile or assessed for reachability.
- A complete live route-by-route authorization audit, recovery/cleanup tests, real SMTP and reverse-proxy TLS verification, and assistive-technology checks were not performed.
- Application sign-out does not revoke an independent identity-provider SSO session, and requests already in flight can finish. Restoring an older database backup can remove revocations; follow the signing-secret and provider-session recovery steps in the deployment guide.
- No high-confidence ownership bypass or archive/XML injection issue was confirmed in the inspected paths. This is not a certification that those areas are vulnerability-free.
