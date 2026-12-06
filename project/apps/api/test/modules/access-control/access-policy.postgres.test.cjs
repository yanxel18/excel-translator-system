const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { Client } = require("pg");
const { ServiceUnavailableException } = require("@nestjs/common");
const {
  AccessPolicyService,
  DEFAULT_ACCESS_POLICY,
} = require("../../../dist/modules/access-control/access-policy.service");
const { PrismaService } = require("../../../dist/modules/persistence/prisma.service");

test("a real missing policy table or row denies access until the saved policy is restored", {
  skip: process.env.RUN_ACCESS_POLICY_POSTGRES_TESTS !== "1" &&
    "Set RUN_ACCESS_POLICY_POSTGRES_TESTS=1 to use a disposable PostgreSQL container.",
  timeout: 90000,
}, async (t) => {
  const docker = (...args) =>
    execFileSync("docker", args, { encoding: "utf8", timeout: 30000, stdio: "pipe" }).trim();
  const name = `access-policy-test-${randomUUID()}`;
  const password = randomUUID();
  const previousUrl = process.env.DATABASE_URL;
  let containerId;
  let prisma;
  let client;
  t.after(async () => {
    try {
      await prisma?.$disconnect();
      await client?.end();
    } finally {
      if (previousUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previousUrl;
      if (containerId) {
        assert.equal(
          docker("inspect", "--format", '{{index .Config.Labels "access-policy-test-owner"}}', containerId),
          name,
        );
        docker("rm", "--force", "--volumes", containerId);
      }
    }
  });

  containerId = docker(
    "run", "--pull=never", "--rm", "--detach",
    "--name", name, "--label", `access-policy-test-owner=${name}`,
    "-e", `POSTGRES_PASSWORD=${password}`, "-e", "POSTGRES_DB=access_policy_disposable",
    "-v", "/var/lib/postgresql/data", "-p", "127.0.0.1::5432", "postgres:16-alpine",
  );
  const binding = docker("port", containerId, "5432/tcp");
  assert.match(binding, /^127\.0\.0\.1:\d+$/);
  const port = Number(binding.slice(binding.lastIndexOf(":") + 1));
  assert.ok(port > 0 && port !== 5432);
  for (let attempt = 0; ; attempt++) {
    try {
      docker("exec", containerId, "pg_isready", "-h", "127.0.0.1", "-U", "postgres");
      break;
    } catch (error) {
      if (attempt >= 30) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  const url = `postgresql://postgres:${password}@127.0.0.1:${port}/access_policy_disposable`;
  process.env.DATABASE_URL = url;
  client = new Client({ connectionString: url });
  await client.connect();
  prisma = new PrismaService();
  const service = new AccessPolicyService(prisma);

  await assert.rejects(service.allows("GENERAL", "jobs"), ServiceUnavailableException);
  await client.query(`
    CREATE TABLE "AccessPolicy" (
      "id" TEXT PRIMARY KEY, "version" INTEGER NOT NULL,
      "permissions" JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL
    )
  `);
  await assert.rejects(service.get(), ServiceUnavailableException);
  const saved = structuredClone(DEFAULT_ACCESS_POLICY);
  saved.roles.GENERAL.jobs = false;
  saved.vocabularySharingAcrossBases = false;
  await client.query(
    'INSERT INTO "AccessPolicy" ("id", "version", "permissions", "updatedAt") VALUES ($1, $2, $3, NOW())',
    ["default", 4, JSON.stringify(saved)],
  );
  assert.equal(await service.allows("GENERAL", "jobs"), false);
  const restored = await service.get();
  assert.equal(restored.version, 4);
  assert.equal(restored.vocabularySharingAcrossBases, false);
});
