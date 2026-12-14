INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261214-translation-docs-theme',
  'Brand the documentation for workbook translation',
  'The bilingual documentation now uses a workbook translation mark and a coordinated light and dark theme with clearer navigation, typography, and diagrams.',
  '2026-12-14T13:20:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
