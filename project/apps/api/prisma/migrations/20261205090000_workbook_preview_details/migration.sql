INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-workbook-preview-details',
  'Show workbook details in previews',
  'Workbook previews now show an Excel icon, translator, file size, translation date, and file type beside the filename.',
  '2026-12-05T00:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;