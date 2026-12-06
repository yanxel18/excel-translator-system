INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-profile-missing-username',
  'Keep profile updates safe with incomplete account details',
  'Profile responses now assign the general access level when a username is missing, avoiding a failed response without granting elevated access.',
  '2026-12-06T00:57:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
