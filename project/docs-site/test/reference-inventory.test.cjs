const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const site = path.resolve(__dirname, "..");
const root = path.resolve(site, "..", "..");
const schema = fs.readFileSync(
  path.join(root, "project", "apps", "api", "prisma", "schema.prisma"),
  "utf8",
);
const models = [...schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)];
const enums = [...schema.matchAll(/^enum\s+(\w+)\s*\{([\s\S]*?)^\}/gm)];
const modelNames = new Set(models.map((match) => match[1]));
const packageRoots = {
  root,
  api: path.join(root, "project", "apps", "api"),
  web: path.join(root, "project", "apps", "web"),
  docs: site,
};

function reference(locale, name) {
  const content = locale === "en"
    ? path.join(site, "docs")
    : path.join(site, "i18n", "ja", "docusaurus-plugin-content-docs", "current");
  return fs.readFileSync(path.join(content, "reference", `${name}.mdx`), "utf8");
}

for (const locale of ["en", "ja"]) {
  test(`${locale} database designs match Prisma scalar fields and types`, () => {
    const lines = reference(locale, "database-design").split(/\r?\n/);
    const documentedTables = lines.flatMap((line) => {
      const match = line.match(/^\| `(\w+)` \| `[^`]+`:/);
      return match ? [match[1]] : [];
    });
    assert.deepEqual(documentedTables.sort(), [...modelNames].sort(), "Database table inventory differs from the schema");
    for (const [, name, body] of models) {
      const row = lines.find((line) => line.startsWith(`| \`${name}\` |`));
      assert.ok(row, `Missing table ${name}`);

      const expected = new Map();
      for (const line of body.split(/\r?\n/)) {
        const field = line.match(/^\s*(\w+)\s+(\w+(?:\[\])?\??)(.*)$/);
        if (!field || modelNames.has(field[2].replace(/\[\]|\?/g, ""))) continue;
        let type = field[2];
        if (field[3].includes("@db.Uuid")) type = type.replace("String", "UUID");
        if (field[3].includes("@db.Timestamptz")) type = type.replace("DateTime", "Timestamptz");
        expected.set(field[1], type);
      }

      const documented = new Map();
      for (const group of row.split("|")[2].split(";")) {
        const match = group.trim().match(/^`([^`]+)`:\s*(.+)$/);
        assert.ok(match, `Invalid field group in ${name}: ${group}`);
        for (const field of match[2].matchAll(/`([^`]+)`/g)) {
          assert.ok(!documented.has(field[1]), `Duplicate ${name}.${field[1]}`);
          documented.set(field[1], match[1]);
        }
      }
      assert.deepEqual(
        [...documented].sort(([a], [b]) => a.localeCompare(b)),
        [...expected].sort(([a], [b]) => a.localeCompare(b)),
        `${name} scalar fields differ from the Prisma schema`,
      );
    }
  });

  test(`${locale} database enum values match the Prisma schema`, () => {
    const lines = reference(locale, "database-design").split(/\r?\n/);
    for (const [, name, body] of enums) {
      const row = lines.find((line) => line.startsWith(`| \`${name}\` |`));
      assert.ok(row, `Missing enum ${name}`);
      const actual = [...row.split("|")[2].matchAll(/`([^`]+)`/g)].map((match) => match[1]);
      const expected = body.split(/\r?\n/).flatMap((line) => {
        const match = line.match(/^\s*(\w+)\s*$/);
        return match ? [match[1]] : [];
      });
      assert.deepEqual(actual, expected, `${name} enum values differ from the Prisma schema`);
    }
  });

  test(`${locale} ERD contains the schema's foreign-key relationships`, () => {
    const expected = [];
    for (const [, child, body] of models) {
      for (const line of body.split(/\r?\n/)) {
        const relation = line.match(/^\s*\w+\s+(\w+)(\??)\s+@relation\(\s*fields:\s*\[/);
        if (relation) expected.push(`${relation[1]} ${relation[2] ? "|o" : "||"} ${child}`);
      }
    }

    const source = reference(locale, "database-design").match(/```mermaid\s+erDiagram([\s\S]*?)```/);
    assert.ok(source, "Missing entity relationship diagram");
    const actual = source[1].split(/\r?\n/).flatMap((line) => {
      if (!line.trim()) return [];
      const relation = line.match(/^\s*(\w+)\s+(\|o|\|\|)--o\{\s+(\w+)\s*:/);
      assert.ok(relation, `Unrecognized ERD relationship: ${line}`);
      return [`${relation[1]} ${relation[2]} ${relation[3]}`];
    });
    assert.deepEqual(actual.sort(), expected.sort(), "ERD relationships differ from the Prisma schema");
  });

  test(`${locale} software BOM includes locked direct dependencies`, () => {
    const lines = reference(locale, "bill-of-materials").split(/\r?\n/);
    const expectedRows = [];
    for (const [scope, directory] of Object.entries(packageRoots)) {
      const manifest = JSON.parse(fs.readFileSync(path.join(directory, "package.json"), "utf8"));
      const lock = JSON.parse(fs.readFileSync(path.join(directory, "package-lock.json"), "utf8"));
      for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
        expectedRows.push(`${scope}:${name}`);
        const entry = lock.packages[`node_modules/${name}`];
        assert.ok(entry?.version, `Missing locked version for ${scope}:${name}`);
        const row = lines.find((line) => line.startsWith(`| \`${scope}\` | \`${name}\` |`));
        assert.ok(row, `Missing BOM entry ${scope}:${name}`);
        assert.ok(row.includes(`| \`${entry.version}\` |`), `Wrong version for ${scope}:${name}`);
        const runtime = Object.hasOwn(manifest.dependencies ?? {}, name);
        const section = locale === "ja" ? (runtime ? "実行時" : "開発") : (runtime ? "Runtime" : "Development");
        assert.ok(row.includes(`| ${section} |`), `Wrong dependency section for ${scope}:${name}`);
        if (entry.license) {
          assert.ok(row.includes(`| \`${entry.license}\` |`), `Wrong license for ${scope}:${name}`);
        } else {
          assert.ok(row.includes(locale === "ja" ? "| 未記録 |" : "| not recorded |"), `Unrecorded license for ${scope}:${name} should be labeled`);
        }
      }
    }
    const documentedRows = lines.flatMap((line) => {
      const match = line.match(/^\| `(root|api|web|docs)` \| `([^`]+)` \|/);
      return match ? [`${match[1]}:${match[2]}`] : [];
    });
    assert.deepEqual(documentedRows.sort(), expectedRows.sort(), "Direct-dependency inventory differs from the manifests");
  });
}

for (const locale of ["en", "ja"]) {
  test(`${locale} architecture sequence messages avoid Mermaid statement separators`, () => {
    const source = reference(locale, "architecture");
    const sequence = source.match(/```mermaid\s*\r?\n([\s\S]*?sequenceDiagram[\s\S]*?)```/);
    assert.ok(sequence, "Architecture reference should contain a sequence diagram");
    const messages = sequence[1].split(/\r?\n/)
      .filter((line) => /^\s*\w+.*->>.*:/.test(line));
    assert.ok(messages.length > 0, "Sequence diagram should contain message lines");
    for (const message of messages)
      assert.doesNotMatch(message, /;/, `${locale} sequence message: ${message.trim()}`);
  });
}
