INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-upload-recovery-verification',
  'Improve browser recovery and layout checks',
  'Automated browser checks now verify resumed uploads against saved jobs and wait for the navigation resize animation before measuring the profile chart.',
  '2026-12-05T14:25:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
