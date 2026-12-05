INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-container-test-artifacts',
  'Keep test artifacts out of API images',
  'API container builds now exclude test files and temporary test data. API tests continue to run from the source checkout.',
  '2026-12-05T14:32:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
