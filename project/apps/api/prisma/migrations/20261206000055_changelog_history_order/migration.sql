INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-chronological-history',
  'Keep changelog updates in date order',
  'The built-in Changelog now lists updates from newest to oldest when database history is empty, including across pages.',
  '2026-12-05T14:23:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
