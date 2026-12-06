INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-fail-closed-access-policy',
  'Keep access restrictions when policy is unavailable',
  'Protected features now stop when the access policy table or saved policy is unavailable instead of restoring default permissions. Administrators can check migrations and restore saved policies from backup.',
  '2026-12-05T14:56:49.000Z'
) ON CONFLICT ("id") DO NOTHING;
