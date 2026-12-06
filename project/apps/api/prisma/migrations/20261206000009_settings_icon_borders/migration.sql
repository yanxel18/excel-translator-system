INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-settings-icon-borders',
  'Remove borders from System Settings icons',
  'System Settings heading and record icons no longer have borders around their icon tiles. Navigation and panel boundaries remain unchanged.',
  '2026-12-05T19:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
