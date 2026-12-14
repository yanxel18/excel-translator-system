INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261214-fix-architecture-mermaid',
  'Fix the architecture lifecycle diagram',
  'The English architecture reference now renders its translation lifecycle diagram instead of showing a Mermaid parse error.',
  '2026-12-14T13:14:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
