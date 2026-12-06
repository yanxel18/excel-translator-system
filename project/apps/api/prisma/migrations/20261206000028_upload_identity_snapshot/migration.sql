ALTER TABLE "UploadSession"
  ADD COLUMN "snapshotCapturedAt" TIMESTAMPTZ(3),
  ADD COLUMN "snapshotUsername" TEXT,
  ADD COLUMN "snapshotGid" TEXT,
  ADD COLUMN "snapshotBaseId" TEXT,
  ADD COLUMN "snapshotBaseCode" TEXT;

ALTER TABLE "TranslationJob"
  ADD COLUMN "snapshotCapturedAt" TIMESTAMPTZ(3),
  ADD COLUMN "snapshotUsername" TEXT,
  ADD COLUMN "snapshotGid" TEXT,
  ADD COLUMN "snapshotBaseId" TEXT,
  ADD COLUMN "snapshotBaseCode" TEXT;

INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt") VALUES ('changelog-20261205-upload-identity-snapshot', 'Record upload-time ownership details', 'New resumable uploads retain the uploader and Base details recorded when the upload starts, even if those details later change. Existing uploads are left unchanged.', '2026-12-05T23:59:58.000Z') ON CONFLICT ("id") DO NOTHING;
