INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-email-tabs-docs-prefix',
  'Separate email settings and repair documentation routes',
  'Email delivery and password reset messages now have separate tabs with translated Japanese and Chinese labels. System Settings heading icons use the simple colored icon treatment. Documentation now builds under /excel-convert-docs/, while the previous path remains available through a local development proxy rewrite.',
  '2026-12-05T18:30:00.000Z'
)
ON CONFLICT ("id") DO NOTHING;