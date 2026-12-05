INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-bilingual-documentation-foundation',
  'Start bilingual system documentation',
  'A new English and Japanese Docusaurus site now introduces the application, first installation, Translation History, System Settings, access rules, workbook file handling, and technical architecture with Mermaid diagrams.',
  '2026-12-05T13:00:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
