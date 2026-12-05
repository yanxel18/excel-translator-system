INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-email-heading-icon-accent',
  'Color the Email settings heading icon',
  'The Email settings title icon now uses the same blue accent as the other System Settings panel icons.',
  '2026-12-05T20:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
