CREATE FUNCTION "protectUploadIdentitySnapshot"() RETURNS trigger AS $$
BEGIN
  IF OLD."snapshotCapturedAt" IS NOT NULL AND
     ROW(NEW."snapshotCapturedAt", NEW."snapshotUsername", NEW."snapshotGid", NEW."snapshotBaseId", NEW."snapshotBaseCode")
       IS DISTINCT FROM
     ROW(OLD."snapshotCapturedAt", OLD."snapshotUsername", OLD."snapshotGid", OLD."snapshotBaseId", OLD."snapshotBaseCode") THEN
    RAISE EXCEPTION 'Captured upload identity cannot be changed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "UploadSession_identity_snapshot_immutable"
BEFORE UPDATE ON "UploadSession" FOR EACH ROW EXECUTE FUNCTION "protectUploadIdentitySnapshot"();
CREATE TRIGGER "TranslationJob_identity_snapshot_immutable"
BEFORE UPDATE ON "TranslationJob" FOR EACH ROW EXECUTE FUNCTION "protectUploadIdentitySnapshot"();

CREATE FUNCTION "protectWorkbookSourceHash"() RETURNS trigger AS $$
BEGIN
  IF OLD."sourceSha256" IS NOT NULL AND NEW."sourceSha256" IS DISTINCT FROM OLD."sourceSha256" THEN
    RAISE EXCEPTION 'Recorded workbook source hash cannot be changed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "TranslationJob_source_hash_immutable"
BEFORE UPDATE ON "TranslationJob" FOR EACH ROW EXECUTE FUNCTION "protectWorkbookSourceHash"();

INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt") VALUES ('changelog-20261205-upload-metadata-protection', 'Protect recorded upload details', 'The database now protects captured upload identity details and source hashes from later changes.', '2026-12-05T23:59:59.700Z') ON CONFLICT ("id") DO NOTHING;
