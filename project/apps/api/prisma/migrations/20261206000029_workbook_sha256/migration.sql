ALTER TABLE "TranslationJob" ADD COLUMN "sourceSha256" TEXT;
ALTER TABLE "TranslationJob" ADD CONSTRAINT "TranslationJob_sourceSha256_format"
  CHECK ("sourceSha256" IS NULL OR "sourceSha256" ~ '^[0-9a-f]{64}$');

INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt") VALUES ('changelog-20261205-workbook-source-hash', 'Record workbook integrity hashes', 'New uploaded workbooks receive a SHA-256 digest of their stored source bytes, supporting future integrity checks without changing existing files.', '2026-12-05T23:59:59.000Z') ON CONFLICT ("id") DO NOTHING;
