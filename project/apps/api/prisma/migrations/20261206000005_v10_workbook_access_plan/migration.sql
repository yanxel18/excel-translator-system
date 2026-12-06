INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-v10-workbook-access-plan',
  'Plan workbook and access improvements',
  'Version 10 now tracks investigation of translated workbook repair warnings and stale formula values, documentation-site navigation, and editable permissions for the administrator, moderator, and general-user access levels.',
  '2026-12-05T17:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
