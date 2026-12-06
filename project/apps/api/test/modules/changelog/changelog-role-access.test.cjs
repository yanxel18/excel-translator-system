const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "../../../../..");
const history = fs.readFileSync(path.join(root, "apps/web/src/features/changelog/ChangelogPage.tsx"), "utf8");
const migrations = ["20261205160000_role_access", "20261205170000_role_backfill", "20261205180000_route_load_metadata", "20261206000002_e2e_test_organization", "20261206000003_api_test_organization", "20261206000004_workbook_output_text_fit"]
  .map((name) => fs.readFileSync(path.join(__dirname, "../../../prisma/migrations", name, "migration.sql"), "utf8"))
  .join("\n");

test("new project changelog entries match their database migrations", () => {
  for (const id of ["changelog-20261205-role-access", "changelog-20261205-role-backfill", "changelog-20261205-route-load-metadata", "changelog-20261205-e2e-test-organization", "changelog-20261205-api-test-organization", "changelog-20261205-workbook-output-text-fit"]) {
    assert.match(history, new RegExp(id));
    assert.match(migrations, new RegExp(id));
  }
  assert.ok(history.indexOf("changelog-20261205-route-load-metadata") < history.indexOf("changelog-20261205-role-backfill"));
  assert.ok(history.indexOf("changelog-20261205-role-backfill") < history.indexOf("changelog-20261205-role-access"));
});

test("built-in changelog history is ordered newest first", () => {
  const start = history.indexOf("const initialHistory:");
  const end = history.indexOf("\n];", start);
  assert.ok(start >= 0 && end > start);
  const dates = [...history.slice(start, end).matchAll(/publishedAt:\s*"([^"]+)"/g)]
    .map((match) => Date.parse(match[1]));
  assert.ok(dates.length > 1);
  for (let index = 1; index < dates.length; index++) {
    assert.ok(
      dates[index - 1] >= dates[index],
      `Built-in changelog entries ${index} and ${index + 1} are out of order`,
    );
  }
});

test("recent history entries match their migrations", () => {
  for (const [id, migrationName] of [
    ["changelog-20261205-configurable-access-policy", "20261206000054_access_policy_history"],
    ["changelog-20261205-chronological-history", "20261206000055_changelog_history_order"],
    ["changelog-20261205-container-environment-safety", "20261206000056_container_environment_safety"],
    ["changelog-20261205-upload-recovery-verification", "20261206000057_upload_recovery_verification"],
    ["changelog-20261205-initial-setup-secret-safety", "20261206000058_initial_setup_secret_safety"],
    ["changelog-20261205-private-docs-preview", "20261206000059_private_docs_preview"],
    ["changelog-20261205-database-upgrade-verification", "20261206000060_database_upgrade_verification"],
    ["changelog-20261205-access-history-verification", "20261206000061_access_history_verification"],
    ["changelog-20261205-security-review", "20261206000062_security_review"],
    ["changelog-20261205-container-test-artifacts", "20261206000063_container_test_artifacts"],
    ["changelog-20261205-docs-return-accessibility", "20261206000064_docs_return_accessibility"],
    ["changelog-20261205-fail-closed-access-policy", "20261206000065_fail_closed_access_policy"],
    ["changelog-20261205-secure-reset-links", "20261206000066_secure_reset_links"],
    ["changelog-20261205-revoke-signed-out-sessions", "20261206000067_revoke_signed_out_sessions"],
    ["changelog-20261205-legacy-vocabulary-visibility", "20261206000068_legacy_vocabulary_visibility"],
    ["changelog-20261205-access-recovery-guidance", "20261206000069_access_recovery_and_guidance"],
    ["changelog-20261205-setup-workbook-guidance", "20261206000070_setup_workbook_guidance"],
    ["changelog-20261206-workbook-preview-parser", "20261206000071_sheetjs_preview_patch"],
  ]) {
    const entry = history.split("\n").find((line) => line.includes(`id: "${id}"`));
    assert.ok(entry, `Missing built-in history entry ${id}`);
    const migration = fs.readFileSync(path.join(__dirname, "../../../prisma/migrations", migrationName, "migration.sql"), "utf8");
    const values = [...migration.matchAll(/'((?:''|[^'])*)'/g)].slice(0, 4)
      .map((match) => match[1].replace(/''/g, "'"));
    assert.equal(values.length, 4);
    for (const value of values) assert.ok(entry.includes(value), `${id} differs from its migration`);
  }
});
