INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-general-access-vocabulary-icon',
  'Restore general user access and simplify settings icons',
  'General users keep their intended translate, Translation History, and own-file actions when the access-policy table is not available yet. The Vocabulary heading icon now matches the plain, borderless icons used by other System Settings panels.',
  '2026-12-05T23:45:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;