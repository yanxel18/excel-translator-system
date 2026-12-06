INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES ('changelog-20261205-settings-icon-uniformity', 'Unify System Settings icon colors', 'File processing and Maintenance notices icons in both the navigation and panel headings now use the same muted accent as the other System Settings icons.', '2026-12-05T10:45:00.000Z') ON CONFLICT ("id") DO NOTHING;
