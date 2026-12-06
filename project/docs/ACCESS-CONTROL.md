# Access control reference

**Status:** source behavior as of 2026-12-05. Administrators can configure
per-role capabilities and cross-Base vocabulary sharing in System Settings.
The exhaustive route, UI, and persistence audit remains in progress.

## Interface languages

The complete Access levels panel supports English, Japanese, and Chinese
through the shared locale provider: column headings, capability and scope
descriptions, sharing controls, checkbox accessible names, loading, save
confirmation, and known load/save/conflict errors. Switching language keeps
unsaved policy edits. Language changes do not alter persisted role/capability
keys or permissions; no database translation columns are needed for this
fixed permission catalog.

## Default roles at a glance

These are defaults; administrators may change capabilities. Ownership and
vocabulary scope restrictions continue to apply when a capability is enabled.

| Area | Administrator | Moderator | General user |
|---|---|---|---|
| Create translation jobs | Yes | Yes | Yes |
| Read, preview, download, or delete translation jobs | Own jobs only | Own jobs only | Own jobs only |
| Read vocabulary groups | All groups | Groups not owned by administrators, across Bases | All groups |
| Create vocabulary groups | Any group | Yes | No |
| Edit or delete a vocabulary group | Any group | Only non-administrator-owned groups in the moderator’s Base | No |
| Add, edit, or delete vocabulary terms | Any group | Only groups the moderator can edit | No |
| Manage users, access levels, and Bases | Yes | No | No |
| Configure sign-in, file processing, maintenance, or email settings | Yes | No | No |
| Update own profile | Yes | Yes | Yes |
| Change local password | Only where the active authentication method allows local passwords | Same | Same |
| Read active maintenance notice and personal notifications | Yes | Yes | Yes |

## What the rules mean

### Translation files and history

Translation jobs and history entries are scoped to their owner. Administrator
status does not grant access to another user’s workbooks. A user can view,
preview, download, and delete their own eligible history items. Deleting a job
also removes the source workbook and its translated output.

Starting or retrying a translation requires both job access and permission to
create translations. If create permission is revoked during an unfinished
upload, its owner can still inspect and cancel that upload; sending more chunks
or completing it requires create permission.

### Vocabulary

- Administrators can manage every vocabulary group and term.
- Moderators can see groups owned by non-administrators, including groups in
  other Bases. They can create groups and manage non-administrator-owned groups
  in their own Base. Administrator-owned groups are hidden from them.
- General users can see all groups and terms but cannot change them by default.
- Vocabulary list responses include a `canEdit` value for UI affordances. The
  service also checks write operations; the UI flag is not the security boundary.

Accounts without a saved access level are treated as general users unless
their username is listed in `ADMIN_USERNAMES`, in which case legacy
administrator access and vocabulary protection remain in effect. An
explicitly saved access level takes precedence.

When cross-Base sharing is disabled, non-administrators see groups owned by
users in their Base, subject to moderator restrictions. An account without a
Base sees only its own groups. A moderator without a Base can edit only their
own eligible groups; two unassigned accounts do not share a Base. When sharing
is enabled, the default read scope in the table applies.

Translation jobs use the same vocabulary visibility rules when settings are
saved and when a job starts or runs. A group must also match the selected
language pair. A policy or Base change can therefore make a previously selected
group unavailable before processing.

### System administration

User and Base management endpoints require JWT authentication and the
`systemAdmin` capability. Application settings use `systemSettings`. Changing
the policy itself also requires an administrator account; administrator access
to policy and user management cannot be disabled. Vocabulary access follows its
separate read, create, and edit capabilities and scope rules.

User management includes assigning account roles, so grant it only to trusted
roles. The last enabled administrator cannot be disabled or demoted. This
check includes legacy accounts whose unsaved role resolves to administrator;
an explicitly saved role takes precedence.

If the policy table or its saved policy row is missing, protected operations
fail with a service-unavailable error rather than restoring default permissions.
For a new installation, apply the database migrations. For an existing
installation, restore the policy schema and saved data from a trusted backup
rather than replacing the saved restrictions with defaults.

## Enforcement points in source

| Rule | Current implementation |
|---|---|
| User management capability | `project/apps/api/src/modules/admin-users/admin-users-v2.controller.ts` uses `JwtAuthGuard` and `AdminAuthGuard` |
| Vocabulary visibility and edit scope | `project/apps/api/src/modules/vocabulary/vocabulary.service.ts` filters group lists and checks group ownership, role, and Base on writes |
| Vocabulary API authentication | `project/apps/api/src/modules/vocabulary/vocabulary.controller.ts` uses `JwtAuthGuard` |
| Translation and extraction | `project/apps/api/src/modules/translation/translation.controller.ts` and `project/apps/api/src/modules/text-extraction/text-extraction.controller.ts` enforce `createJobs`; job/history services enforce ownership |
| User-facing navigation and settings affordances | `project/apps/web/src/features/app-shell/AppNavigation.tsx` and `project/apps/web/src/features/system-settings/` |

## Current limitations and next work

1. A full audit must map every controller route, query, mutation, UI action, and
   ownership check, then add allow/deny regression coverage.
2. The role table above describes defaults and should not be treated as
   a guarantee for routes not listed in the enforcement table until that audit
   is complete.

See [the v9 implementation plan](../../tasks/plan-v9.md) for the proposed
capability matrix and implementation phases.
