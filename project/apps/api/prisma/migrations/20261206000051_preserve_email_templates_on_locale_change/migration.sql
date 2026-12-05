INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-email-template-locale-edits',
  'Keep email template edits when changing language',
  'Changing the application language while editing password-reset templates no longer reloads saved settings over unsaved changes. SMTP save and test delivery, template validation, and English and Japanese template edits are covered by a browser regression check.',
  '2026-12-06T11:10:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
