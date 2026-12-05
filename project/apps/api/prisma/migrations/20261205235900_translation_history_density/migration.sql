INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES ('changelog-20261205-translation-history-density', 'Make Translation history more compact', 'The left menu now names the page Translation history, and its rows use less vertical space while keeping file details, status, usage values, and actions visible.', '2026-12-05T12:00:00.000Z')
ON CONFLICT ("id") DO NOTHING;
