# Security review

**Review date:** 2026-12-05

**Scope:** Defensive, code-only review of authentication/session behavior, route authorization and ownership, workbook uploads and lifecycle, archive/XML parsing, storage, dependencies, and operational recovery. No exploit code or external targets were used.

## Confirmed findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | [authentication.service.ts](project/apps/api/src/modules/authentication/authentication.service.ts) | 23–30, 178–182 | Reset-link configuration permits plaintext HTTP for non-loopback hosts. A public deployment using HTTP could expose emailed reset tokens in transit. | 9/10 |
| 2 | 🟡 MEDIUM | [authentication.controller.ts](project/apps/api/src/modules/authentication/authentication.controller.ts), [ModernApp.tsx](project/apps/web/src/ModernApp.tsx) | 122–124; 335–346 | Sign-out clears browser storage but does not revoke the API token. The token remains valid until expiry or another revocation event. | 9/10 |
| 3 | 🟡 MEDIUM | [access-policy.service.ts](project/apps/api/src/modules/access-control/access-policy.service.ts), [vocabulary.service.ts](project/apps/api/src/modules/vocabulary/vocabulary.service.ts) | 54–61; 87–103 | If the policy table is missing, the API silently uses permissive defaults, potentially restoring disabled capabilities and cross-Base vocabulary access. | 10/10 |

## Findings resolved during PR self-review

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 4 | 🟡 MEDIUM | [API .dockerignore](project/apps/api/.dockerignore), [web .dockerignore](project/apps/web/.dockerignore) | 6–7; 8–9 | Local environment files could enter container build contexts and expose credentials through an image or build cache. Both contexts now exclude environment files. | 10/10 |
| 5 | 🟡 MEDIUM | [installation.service.ts](project/apps/api/src/modules/authentication/installation.service.ts) | 19–32 | First-time setup could overwrite a pre-existing linked file and retain its permissions when writing the secret. Setup now creates a private file and atomically replaces the path. | 10/10 |

An existing local API image was confirmed to contain an environment file; its
contents were not inspected. Do not share that image. If it was ever published
or otherwise exposed, rotate the affected credentials and remove the exposed
copy through the normal incident process. Rebuilding does not remove old images
or build caches.

### Recommended remediation

1. Require HTTPS for non-loopback reset-link origins in production, and fail closed for insecure public origins. Retain HTTP only for local development.
2. Add per-session token revocation and call it during sign-out. Preserve other active sessions unless account-wide revocation is intended.
3. Reject requests when the access-policy table is unavailable rather than applying defaults that may be more permissive than the configured policy.

## Unverified risks and limits

- Filesystem permission safety for persisted workbooks depends on the host's ACLs, umask, and configured data directory; the review did not verify the runtime deployment.
- The container build's `npm ci` reported 35 API dependency advisories (including 17 high and one critical) and two web advisories (including one high). These counts have not been independently triaged for current reachability or exploitability.
- The existing audit register reports Docusaurus dependency findings, including critical/high items. They were not revalidated against the current lockfile or assessed for reachability.
- A complete live route-by-route authorization audit, recovery/cleanup tests, real SMTP and reverse-proxy TLS verification, and assistive-technology checks were not performed.
- No high-confidence ownership bypass or archive/XML injection issue was confirmed in the inspected paths. This is not a certification that those areas are vulnerability-free.
