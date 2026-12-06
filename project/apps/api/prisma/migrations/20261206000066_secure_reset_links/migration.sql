INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-secure-reset-links',
  'Protect password reset links in transit',
  'Password reset emails now require an HTTPS application address outside local loopback development. Unsafe configurations are reported in API logs and no reset link is created.',
  '2026-12-05T15:03:03.000Z'
) ON CONFLICT ("id") DO NOTHING;
