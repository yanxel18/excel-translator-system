INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-email-template-language-docs',
  'Clarify multilingual email template editing',
  'The English and Japanese System Settings guides now explain that switching the application language preserves unsaved password-reset template edits, while each settings tab still requires its own save.',
  '2026-12-05T13:57:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
