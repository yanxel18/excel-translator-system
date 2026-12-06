INSERT INTO "ChangelogEntry" ("id", "title", "details", "publishedAt")
VALUES (
  'changelog-20261206-shape-wrap-text',
  'Wrap text in every translated shape',
  'All three Excel Text Box options are now enabled on shape text in translated worksheets: Resize shape to fit text, Allow text to overflow shape, and Wrap text in shape. Shapes that did not wrap before are resized for wrapped text. Creating a vocabulary group without permission now returns a clear access-denied response.',
  '2026-12-06T10:00:00.000Z'
) ON CONFLICT ("id") DO NOTHING;
