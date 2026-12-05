INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-dialog-action-icons',
  'Align dialog actions and add icons',
  'Dialog action buttons now line up consistently, use clear action icons, and stack neatly on narrow screens.',
  '2026-12-05T01:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;