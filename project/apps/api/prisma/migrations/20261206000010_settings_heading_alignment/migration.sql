INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-settings-heading-alignment',
  'Align System Settings panel headings',
  'Vocabulary, Access levels, and Email settings now place their icons and titles in the same compact row used by the Users panel.',
  '2026-12-05T19:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
