INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-debug-workbook-docs-and-settings',
  'Correct settings layouts and localized documentation links',
  'Vocabulary now uses the shared System Settings card, the duplicate username beside Edit user is removed, and the Documentation menu opens the selected English or Japanese guide directly. Translated shared-string copies no longer carry source-text phonetic offsets. Excel drawing repair and first-open shape sizing remain under investigation.',
  '2026-12-05T18:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
