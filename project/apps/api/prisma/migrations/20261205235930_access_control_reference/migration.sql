INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-access-control-reference',
  'Document current access levels',
  'A standalone access-control reference explains what administrators, moderators, and general users can currently view or change, where the API enforces those rules, and which configurable permissions are still planned.',
  '2026-12-05T12:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
