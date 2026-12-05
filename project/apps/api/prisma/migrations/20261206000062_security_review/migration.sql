INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-security-review',
  'Document security review follow-up',
  'The security review records unresolved authentication and access-policy risks, completed safeguards, and outstanding validation.',
  '2026-12-05T14:31:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
