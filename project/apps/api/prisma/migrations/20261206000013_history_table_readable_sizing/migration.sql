INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-history-table-readable-sizing',
  'Increase Translation History readability',
  'Translation History rows now use larger text and workbook and action icons, with increased row spacing and larger pagination controls.',
  '2026-12-05T21:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
