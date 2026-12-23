INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261223-notification-page-controls',
  'Organize notification history',
  'The Notifications page now supports title and message search, severity filters with live counts, Date/Severity/Flat grouping, mark-all-read, and individual or displayed-item deletion. The compact header-bell preview is unchanged.',
  '2026-12-23T13:45:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
