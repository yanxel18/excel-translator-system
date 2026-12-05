ALTER TABLE "TranslationJob" ADD COLUMN "originalArtifactName" TEXT;
ALTER TABLE "TranslationJob" ADD COLUMN "translatedArtifactName" TEXT;

CREATE FUNCTION "protectWorkbookArtifactNames"() RETURNS trigger AS $$
BEGIN
  IF (OLD."originalArtifactName" IS NOT NULL AND NEW."originalArtifactName" IS DISTINCT FROM OLD."originalArtifactName") OR
     (OLD."translatedArtifactName" IS NOT NULL AND NEW."translatedArtifactName" IS DISTINCT FROM OLD."translatedArtifactName") THEN
    RAISE EXCEPTION 'Recorded workbook artifact names cannot be changed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "TranslationJob_artifact_names_immutable"
BEFORE UPDATE ON "TranslationJob" FOR EACH ROW EXECUTE FUNCTION "protectWorkbookArtifactNames"();

INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt") VALUES ('changelog-20261205-stored-artifact-names', 'Preserve workbook artifact names', 'New jobs now retain stable names for their original and translated workbook artifacts, even when account details change.', '2026-12-05T23:59:59.950Z') ON CONFLICT ("id") DO NOTHING;
