INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-database-upgrade-verification',
  'Improve database upgrade verification',
  'The populated Base upgrade rehearsal now uses a preserved legacy schema and checks the current application after all migrations.',
  '2026-12-05T14:28:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
