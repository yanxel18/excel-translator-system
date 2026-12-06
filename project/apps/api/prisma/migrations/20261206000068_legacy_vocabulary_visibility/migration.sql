INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-legacy-vocabulary-visibility',
  'Restore access to older vocabulary groups',
  'Moderators can now see and use permitted vocabulary groups created by older accounts without a saved access level. Administrator-owned groups remain restricted, and Base sharing settings still apply.',
  '2026-12-05T15:20:25.651Z'
) ON CONFLICT ("id") DO NOTHING;
