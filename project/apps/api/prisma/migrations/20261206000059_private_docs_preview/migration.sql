INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-private-docs-preview',
  'Clarify private documentation previews',
  'The documentation setup guide now points to the local bilingual preview and keeps remote previews private to the authenticated tailnet.',
  '2026-12-05T14:27:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
