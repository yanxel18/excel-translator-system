INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261214-basalt-translation-provider',
  'Support local Basalt translation',
  'Translation jobs can now use a local OpenAI-compatible model such as Basalt, with an optional API key. Existing Ollama installations continue to use their original request format.',
  '2026-12-14T12:02:54.116Z'
) ON CONFLICT ("id") DO NOTHING;
