INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261214-dialog-screenshot-coverage',
  'Picture the remaining user and Base dialogs',
  'The user and Base guides now show the previously missing user details, local password reset, Base edit, Base deletion, and vocabulary deletion dialogs with numbered controls, in English and Japanese.',
  '2026-12-14T12:45:00.000Z'
) ON CONFLICT ("id") DO NOTHING;