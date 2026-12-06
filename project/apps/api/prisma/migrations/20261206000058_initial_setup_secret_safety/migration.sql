INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-initial-setup-secret-safety',
  'Protect the first-time setup secret',
  'The initial setup secret is atomically replaced instead of overwriting an existing file or link, and restarting the API still rotates the secret.',
  '2026-12-05T14:26:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
