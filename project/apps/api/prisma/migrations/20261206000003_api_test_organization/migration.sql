INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-api-test-organization',
  'Group API tests by module',
  'API tests now live under module-based folders that mirror the server source tree. Test helpers have a dedicated support folder, and package scripts point to the reorganized tests.',
  '2026-12-05T15:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
