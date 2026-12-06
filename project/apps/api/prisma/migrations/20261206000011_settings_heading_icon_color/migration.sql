INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-settings-heading-icon-color',
  'Match System Settings icon colors',
  'System Settings menu icons now follow each item’s muted or active text color. Vocabulary, Access levels, and Email settings heading icons use the shared accent color.',
  '2026-12-05T20:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
