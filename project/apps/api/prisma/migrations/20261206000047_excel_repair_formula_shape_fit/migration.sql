INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-excel-repair-formula-shape-fit',
  'Open translated workbooks without repair',
  'Translated workbooks no longer trigger the Excel repair prompt caused by empty rich-text runs. Cells that directly reference translated text now show the translated value on first open, and translated shapes are enlarged so wrapped text is visible without toggling Resize shape to fit text.',
  '2026-12-06T09:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;