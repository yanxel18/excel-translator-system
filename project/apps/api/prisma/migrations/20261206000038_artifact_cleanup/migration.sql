CREATE TABLE "ArtifactCleanup" (
  "jobId" TEXT NOT NULL PRIMARY KEY,
  "ownerId" TEXT NOT NULL,
  "sourcePath" TEXT NOT NULL,
  "outputPath" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT
);
CREATE INDEX "ArtifactCleanup_attempts_createdAt_idx" ON "ArtifactCleanup" ("attempts", "createdAt");

CREATE FUNCTION "preventProcessingJobDeletion"() RETURNS trigger AS $$
BEGIN
  IF OLD."status" = 'PROCESSING' THEN
    RAISE EXCEPTION 'A processing job cannot be deleted';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "TranslationJob_prevent_processing_delete"
BEFORE DELETE ON "TranslationJob" FOR EACH ROW EXECUTE FUNCTION "preventProcessingJobDeletion"();

CREATE FUNCTION "recordDeletedJobArtifacts"() RETURNS trigger AS $$
BEGIN
  INSERT INTO "ArtifactCleanup" ("jobId", "ownerId", "sourcePath", "outputPath")
  VALUES (OLD."id", OLD."ownerId", OLD."sourcePath", OLD."outputPath")
  ON CONFLICT ("jobId") DO NOTHING;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "TranslationJob_record_artifact_cleanup"
AFTER DELETE ON "TranslationJob" FOR EACH ROW EXECUTE FUNCTION "recordDeletedJobArtifacts"();

INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt") VALUES ('changelog-20261205-recoverable-artifact-cleanup', 'Make workbook deletion recoverable', 'Deleted workbook paths are now retained for retry if file cleanup fails, and active translations cannot be deleted by a concurrent request.', '2026-12-05T11:29:15.000Z') ON CONFLICT ("id") DO NOTHING;
