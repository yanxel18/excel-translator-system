INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-database-bom-documentation',
  'Add database and infrastructure references',
  'English and Japanese documentation now includes the database architecture, relationship diagram and table designs, plus a software and infrastructure bill of materials. The dependency list reflects locked direct packages and highlights deployment and licensing considerations.',
  '2026-12-06T11:25:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
