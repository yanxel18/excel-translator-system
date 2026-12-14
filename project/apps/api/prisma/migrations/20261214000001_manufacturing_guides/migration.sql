INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261214-manufacturing-guides',
  'Refresh English and Japanese manufacturing guides',
  'User and technical documentation now have separate navigation, expanded manufacturing workflows, and centered screenshots with numbered controls. Example workbook and account names remain readable, and the profile avatar is visible.',
  '2026-12-14T12:21:55.712Z'
) ON CONFLICT ("id") DO NOTHING;
