INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-access-history-verification',
  'Verify general-user history access',
  'The general-user browser check now waits for a correctly shaped history response and its empty state, rather than only the initial page shell.',
  '2026-12-05T14:29:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
