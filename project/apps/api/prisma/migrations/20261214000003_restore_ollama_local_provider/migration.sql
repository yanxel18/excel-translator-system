INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261214-restore-ollama-provider',
  'Restore Ollama for local translation',
  'Local native and Docker Compose APIs are configured to use the available Ollama server and gemma4:latest model instead of the unavailable Basalt server.',
  '2026-12-14T12:57:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
