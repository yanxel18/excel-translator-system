INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES ('changelog-20261205-email-settings-panel-refresh', 'Polish Email settings and SMTP workflow', 'The Email settings page now matches its navigation title, separates SMTP delivery, localized templates, and test delivery into clear sections, validates credentials and reset-link placeholders, and prevents testing unsaved settings.', '2026-12-05T11:30:00.000Z')
ON CONFLICT ("id") DO NOTHING;
