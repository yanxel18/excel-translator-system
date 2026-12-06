INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-workbook-preview-parser',
  'Update the workbook preview parser',
  'Workbook previews now use an updated SheetJS parser from the vendor''s official release source. The API lockfile pins the package integrity, and regression coverage checks Unicode cell values across multiple sheets.',
  '2026-12-05T15:57:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
