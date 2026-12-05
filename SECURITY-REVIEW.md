# Security review

**Review date:** 2026-12-05

**Scope:** Defensive, code-only review of authentication/session behavior, route authorization and ownership, workbook uploads and lifecycle, archive/XML parsing, storage, dependencies, and operational recovery. No exploit code or external targets were used.

## Confirmed findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | [authentication.service.ts](project/apps/api/src/modules/authentication/authentication.service.ts) | 23–30, 178–182 | Reset-link configuration permits plaintext HTTP for non-loopback hosts. A public deployment using HTTP could expose emailed reset tokens in transit. | 9/10 |
| 2 | 🟡 MEDIUM | [authentication.controller.ts](project/apps/api/src/modules/authentication/authentication.controller.ts), [ModernApp.tsx](project/apps/web/src/ModernApp.tsx) | 122–124; 335–346 | Sign-out clears browser storage but does not revoke the API token. The token remains valid until expiry or another revocation event. | 9/10 |

### Recommended remediation

1. Require HTTPS for non-loopback reset-link origins in production, and fail closed for insecure public origins. Retain HTTP only for local development.
2. Add per-session token revocation and call it during sign-out. Preserve other active sessions unless account-wide revocation is intended.

## Unverified risks and limits

- Filesystem permission safety for persisted workbooks depends on the host's ACLs, umask, and configured data directory; the review did not verify the runtime deployment.
- The existing audit register reports Docusaurus dependency findings, including critical/high items. They were not revalidated against the current lockfile or assessed for reachability.
- A complete live route-by-route authorization audit, recovery/cleanup tests, real SMTP and reverse-proxy TLS verification, and assistive-technology checks were not performed.
- No high-confidence ownership bypass or archive/XML injection issue was confirmed in the inspected paths. This is not a certification that those areas are vulnerability-free.
