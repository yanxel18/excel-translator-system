INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-security-review-findings',
  'Record the defensive security review',
  'The security review documents two medium-risk authentication findings: public reset-link configurations that permit HTTP, and API sessions that remain valid after sign-out. It records recommended remediation and unverified areas; no security fixes are claimed.',
  '2026-12-05T13:57:03.000Z'
) ON CONFLICT ("id") DO NOTHING;
