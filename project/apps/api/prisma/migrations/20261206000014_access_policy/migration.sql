CREATE TABLE "AccessPolicy" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "version" INTEGER NOT NULL DEFAULT 1,
  "permissions" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccessPolicy_pkey" PRIMARY KEY ("id")
);

INSERT INTO "AccessPolicy" ("id", "version", "permissions", "updatedAt") VALUES (
  'default', 1,
  '{"roles":{"ADMINISTRATOR":{"createJobs":true,"jobs":true,"vocabularyRead":true,"vocabularyCreate":true,"vocabularyEdit":true,"systemAdmin":true,"systemSettings":true,"profile":true,"notices":true},"MODERATOR":{"createJobs":true,"jobs":true,"vocabularyRead":true,"vocabularyCreate":true,"vocabularyEdit":true,"systemAdmin":false,"systemSettings":false,"profile":true,"notices":true},"GENERAL":{"createJobs":true,"jobs":true,"vocabularyRead":true,"vocabularyCreate":false,"vocabularyEdit":false,"systemAdmin":false,"systemSettings":false,"profile":true,"notices":true}},"vocabularySharingAcrossBases":true}'::jsonb,
  CURRENT_TIMESTAMP
);
