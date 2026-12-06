INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-profile-visual-refresh',
  'Refresh the profile overview',
  'Profile banners now use a stable GID-based color palette. The profile highlights email and edit actions, while overview and usage cards have larger gradient metrics with animated seven-day sparklines.',
  '2026-12-05T02:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;