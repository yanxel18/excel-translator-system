INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261223-live-workbook-preview-docs',
  'Show live workbook previews in the docs',
  'The Translation history guide now captures a real ibisOffice preview of a synthetic quality-inspection workbook, with readiness checks so the screenshot cannot be published blank.',
  '2026-12-23T14:25:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
