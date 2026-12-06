INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-workbook-output-text-fit',
  'Refresh formulas and fit translated shape text',
  'Translated workbooks now request automatic full calculation when opened. Text bodies in selected worksheet drawings enable shape auto-fit and text overflow, while preserving existing text formatting and shape geometry.',
  '2026-12-05T16:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
