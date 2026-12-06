INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-fix-documentation-screenshots',
  'Restore images in bilingual documentation',
  'English and Japanese guides now show application screenshots beneath their numbered annotations, with aligned markers on desktop and mobile screens. Screenshot links still open the full-size image.',
  '2026-12-06T11:20:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
