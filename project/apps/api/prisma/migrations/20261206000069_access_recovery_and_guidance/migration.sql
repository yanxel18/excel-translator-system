INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-access-recovery-guidance',
  'Clarify and protect access settings',
  'The access panel now explains which permissions can be granted to other roles. Older administrator accounts are also included when protecting the last enabled administrator from being disabled or demoted.',
  '2026-12-05T15:30:47.268Z'
) ON CONFLICT ("id") DO NOTHING;
