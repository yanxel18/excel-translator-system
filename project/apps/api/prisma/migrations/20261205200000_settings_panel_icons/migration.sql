INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES ('changelog-20261205-settings-panel-icons', 'Color icons inside settings panels', 'The File processing and Maintenance notices panel headings now use distinct accent colors for their icons, matching the visual treatment used elsewhere in the application.', '2026-12-05T10:30:00.000Z') ON CONFLICT ("id") DO NOTHING;
