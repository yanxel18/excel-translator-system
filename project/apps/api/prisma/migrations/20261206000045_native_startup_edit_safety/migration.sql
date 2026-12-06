INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-native-startup-edit-safety',
  'Protect native startup and access edits',
  'Starting development twice no longer risks stopping the existing database. Access sharing cannot change while a save is pending, language switching retains unsaved permissions, and browser titles use a readable separator. Regression fixtures now support the same-origin development API.',
  '2026-12-05T12:26:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
