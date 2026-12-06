CREATE TABLE "RevokedSessionToken" (
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ(3),
  CONSTRAINT "RevokedSessionToken_pkey" PRIMARY KEY ("tokenHash")
);

CREATE INDEX "RevokedSessionToken_expiresAt_idx" ON "RevokedSessionToken"("expiresAt");

INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261205-revoke-signed-out-sessions',
  'Protect signed-out sessions',
  'Signing out now invalidates the current application session on the server without signing out other sessions. If the server cannot confirm sign-out, the browser clears its local session and displays a warning.',
  '2026-12-05T15:07:48.000Z'
) ON CONFLICT ("id") DO NOTHING;
