INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-configurable-access-policy',
  'Configure access by role',
  'Administrators can change role capabilities and cross-Base vocabulary sharing in the Access levels settings. Ownership and Base boundaries continue to apply.',
  '2026-12-05T14:22:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
