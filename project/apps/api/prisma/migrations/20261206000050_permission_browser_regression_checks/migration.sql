INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-permission-browser-regression-checks',
  'Strengthen permission and browser regression checks',
  'Regression checks now exercise allowed and denied job, history, profile, notification, and progress requests, along with administrator settings and upload permissions. Browser fixtures were refreshed for the current navigation and sign-in behavior. Live-account and deployment acceptance checks remain separate.',
  '2026-12-06T11:05:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
