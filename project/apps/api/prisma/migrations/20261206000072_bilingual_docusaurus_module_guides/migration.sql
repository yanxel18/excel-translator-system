INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-bilingual-docusaurus-guides',
  'Expand bilingual guides with annotated screenshots',
  'English and Japanese Docusaurus guides now include annotated screenshots for the verified workspace, translation settings, history actions, vocabulary, access levels, email settings, profile, and notifications. Added profile, notifications, and local development route guides, with Mermaid diagrams for setup, authorization, vocabulary sharing, password recovery, and service routing. Screenshots use synthetic documentation data; unpictured dialogs and remaining audit gaps are stated explicitly.',
  '2026-12-06T11:15:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
