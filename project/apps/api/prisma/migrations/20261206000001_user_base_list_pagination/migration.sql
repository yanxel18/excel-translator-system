INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-user-base-list-pagination',
  'Load all Bases when editing users',
  'The administrator user editor now loads every Base across paginated results, so users can be reassigned even when their destination Base is beyond the first 50 entries. The edit form clarifies that assignment changes apply when saved.',
  '2026-12-05T14:15:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
