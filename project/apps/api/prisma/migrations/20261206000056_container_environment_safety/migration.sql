INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-container-environment-safety',
  'Keep local environment files out of container images',
  'Local API and web environment files are now excluded from container builds so development secrets are not copied into container images.',
  '2026-12-05T14:24:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
