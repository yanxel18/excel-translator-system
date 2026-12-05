INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-access-levels-panel',
  'Show access details in System Settings',
  'Administrators can open an Access levels panel in System Settings to review the current administrator, moderator, and general-user capabilities and scope, including which rules are still fixed rather than configurable.',
  '2026-12-05T13:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
