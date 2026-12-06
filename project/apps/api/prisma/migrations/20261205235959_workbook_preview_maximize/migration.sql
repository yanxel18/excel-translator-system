INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-workbook-preview-maximize',
  'Maximize workbook previews',
  'The workbook preview dialog in Translation History and Workspace now has maximize and restore controls. Maximized previews use the available viewport height for the ibisOffice editor.',
  '2026-12-05T14:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
