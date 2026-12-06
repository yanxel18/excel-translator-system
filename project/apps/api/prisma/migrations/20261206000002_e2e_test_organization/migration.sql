INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-e2e-test-organization',
  'Organize browser tests by feature',
  'Browser end-to-end tests now live in a feature-based tests/e2e tree, and Playwright and npm test commands use the new locations.',
  '2026-12-05T14:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;
