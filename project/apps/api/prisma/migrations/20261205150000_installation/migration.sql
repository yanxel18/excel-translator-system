CREATE TYPE "AccessLevel" AS ENUM ('ADMINISTRATOR','MODERATOR','GENERAL');
ALTER TABLE "User" ADD COLUMN "accessLevel" "AccessLevel";
CREATE TABLE "Installation" ("id" TEXT PRIMARY KEY, "initialized" BOOLEAN NOT NULL);
INSERT INTO "Installation" VALUES ('default', EXISTS(SELECT 1 FROM "User"));
INSERT INTO "ChangelogEntry" ("id","title","details","publishedAt") VALUES ('changelog-20261205-first-install','Unlock first-time setup','New installations guide the installer through creating the first administrator and base.','2026-12-05T06:00:00Z') ON CONFLICT ("id") DO NOTHING;
