INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261223-mermaid-layout-readability',
  'Improve documentation diagrams',
  'Mermaid diagrams are now centered and spaced consistently, with wider readable labels and no clipped text across the English and Japanese documentation.',
  '2026-12-23T14:15:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
