INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-setup-workbook-guidance',
  'Update setup and workbook guidance',
  'Setup instructions now describe the one-time administrator setup instead of obsolete account environment variables. English and Japanese workbook guides now distinguish implemented upload metadata and configurable access from remaining verification and retention work.',
  '2026-12-05T15:34:29.481Z'
) ON CONFLICT ("id") DO NOTHING;
