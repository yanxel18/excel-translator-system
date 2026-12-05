INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-short-translated-download-names',
  'Use shorter translated workbook filenames',
  'Translated downloads from Workspace and Translation history now use the original workbook name followed by -translated in English or Chinese, or -翻訳済み in Japanese, based on the application language. Download names no longer include timestamps or job IDs. Original downloads and stored artifact metadata are unchanged.',
  '2026-12-06T11:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
