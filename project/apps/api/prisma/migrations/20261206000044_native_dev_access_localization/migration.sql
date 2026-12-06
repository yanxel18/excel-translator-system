INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-native-dev-access-localization',
  'Localize access settings and run native development',
  'Access level labels, permission descriptions, controls, and status messages now follow English, Japanese, or Chinese. Native development starts PostgreSQL, API watch mode, Vite, and ibisOffice without Docker builds, with local API, preview, and documentation subpaths.',
  '2026-12-05T12:10:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
