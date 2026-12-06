INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-documentation-subpath',
  'Open system documentation from the app',
  'The application menu now links to the bilingual documentation below /excel-converter-docs/. The documentation navbar links back to the app, and the site uses the Excel Translator SVG mark as its favicon.',
  '2026-12-05T17:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
