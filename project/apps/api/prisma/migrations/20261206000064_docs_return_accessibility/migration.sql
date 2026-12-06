INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-docs-return-accessibility',
  'Clarify the documentation return link',
  'The documentation link back to the application stays in the same tab and is no longer labeled as opening a new tab.',
  '2026-12-05T14:33:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
