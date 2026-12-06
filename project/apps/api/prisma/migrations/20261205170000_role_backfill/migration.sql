ALTER TABLE "User" ALTER COLUMN "accessLevel" SET DEFAULT 'GENERAL';
WITH first_user AS (
  SELECT "id" FROM "User" ORDER BY "createdAt", "id" LIMIT 1
)
UPDATE "User"
SET "accessLevel" = CASE WHEN "id" = (SELECT "id" FROM first_user) THEN 'ADMINISTRATOR'::"AccessLevel" ELSE 'GENERAL'::"AccessLevel" END
WHERE "accessLevel" IS NULL;
INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES ('changelog-20261205-role-backfill', 'Set safe default user access', 'Existing installations keep a working administrator account, and newly added accounts start as general users until an administrator assigns a different level. Vocabulary is grouped under system settings and remains available read-only to general users.', '2026-12-05T08:00:00.000Z') ON CONFLICT ("id") DO NOTHING;