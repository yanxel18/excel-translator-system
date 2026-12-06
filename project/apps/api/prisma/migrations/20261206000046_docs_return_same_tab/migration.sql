INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-docs-return-same-tab',
  'Return from documentation in the same tab',
  'The English and Japanese documentation return link now opens the application subpath in the current tab, preserving a predictable Back and Forward navigation flow.',
  '2026-12-05T12:31:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
