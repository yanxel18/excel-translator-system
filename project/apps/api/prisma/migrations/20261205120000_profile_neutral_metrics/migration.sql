INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-profile-neutral-metrics',
  'Simplify profile metric colors',
  'Profile and usage values now use neutral text, and translation settings keep their action buttons aligned on one row on desktop.',
  '2026-12-05T03:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;