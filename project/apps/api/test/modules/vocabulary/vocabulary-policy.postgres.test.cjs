const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const api = path.resolve(__dirname, "../../..");

test("vocabulary sharing and edits respect persisted roles and Bases over HTTP", {
  skip: process.env.RUN_VOCABULARY_POSTGRES_TESTS !== "1" &&
    "Set RUN_VOCABULARY_POSTGRES_TESTS=1 to use a disposable PostgreSQL container.",
  timeout: 180000,
}, async (t) => {
  const docker = (...args) =>
    execFileSync("docker", args, { encoding: "utf8", timeout: 60000, stdio: "pipe" }).trim();
  const name = `vocabulary-policy-${randomUUID()}`;
  const password = randomUUID();
  const keys = ["DATABASE_URL", "DATA_DIR", "JWT_SECRET", "LOCAL_AUTH_ENABLED", "BASE_PATH", "ADMIN_USERNAMES"];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  let containerId, scratch, app;
  t.after(async () => {
    const errors = [];
    try { await app?.close(); } catch (error) { errors.push(error); }
    if (containerId) {
      try {
        assert.equal(docker("inspect", "--format", '{{index .Config.Labels "vocabulary-test-owner"}}', containerId), name);
        docker("rm", "--force", "--volumes", containerId);
      } catch (error) { errors.push(error); }
    }
    try { if (scratch) await fs.rm(scratch, { recursive: true, force: true }); } catch (error) { errors.push(error); }
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    if (errors.length) throw new AggregateError(errors, "Vocabulary test cleanup failed.");
  });

  scratch = await fs.mkdtemp(path.join(__dirname, ".vocabulary-policy-"));
  containerId = docker("run", "--pull=never", "--rm", "--detach",
    "--name", name, "--label", `vocabulary-test-owner=${name}`,
    "-e", `POSTGRES_PASSWORD=${password}`, "-e", "POSTGRES_DB=vocabulary_test",
    "-v", "/var/lib/postgresql/data", "-p", "127.0.0.1::5432", "postgres:16-alpine");
  const binding = docker("port", containerId, "5432/tcp");
  assert.match(binding, /^127\.0\.0\.1:\d+$/);
  for (let attempt = 0; ; attempt++) {
    try {
      docker("exec", containerId, "pg_isready", "-h", "127.0.0.1", "-U", "postgres", "-d", "vocabulary_test");
      break;
    } catch (error) {
      if (attempt >= 30) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  process.env.DATABASE_URL = `postgresql://postgres:${password}@127.0.0.1:${binding.split(":").pop()}/vocabulary_test`;
  process.env.DATA_DIR = path.join(scratch, "data");
  process.env.JWT_SECRET = randomUUID();
  process.env.LOCAL_AUTH_ENABLED = "true";
  process.env.ADMIN_USERNAMES = " LEGACY-ADMIN, GENERAL ";
  delete process.env.BASE_PATH;
  await fs.mkdir(process.env.DATA_DIR);
  execFileSync(process.execPath, [path.join(api, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], {
    cwd: api, env: process.env, encoding: "utf8", timeout: 120000, stdio: "pipe",
  });

  const { NestFactory } = require("@nestjs/core");
  const { AppModule } = require("../../../dist/app.module");
  const { PrismaService } = require("../../../dist/modules/persistence/prisma.service");
  const { hashPassword } = require("../../../dist/modules/authentication/passwords");
  const start = async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix("api");
    await app.listen(0, "127.0.0.1");
    return { base: await app.getUrl(), prisma: app.get(PrismaService) };
  };
  let { base, prisma } = await start();
  await prisma.installation.update({ where: { id: "default" }, data: { initialized: true } });
  const baseA = await prisma.base.create({ data: { code: "BASEA", name: "Base A" } });
  const baseB = await prisma.base.create({ data: { code: "BASEB", name: "Base B" } });
  const passwordHash = await hashPassword("disposable-test-password");
  const users = {};
  for (const [username, accessLevel, baseId] of [
    ["admin", "ADMINISTRATOR", baseA.id],
    ["moderator", "MODERATOR", baseA.id],
    ["general", "GENERAL", baseA.id],
    ["legacy", null, baseA.id],
    ["legacy-admin", null, baseA.id],
    ["otherBase", "GENERAL", baseB.id],
    ["unassignedModerator", "MODERATOR", null],
    ["unassignedGeneral", "GENERAL", null],
  ]) {
    users[username] = await prisma.user.create({
      data: { username, accessLevel, baseId, passwordHash },
    });
  }
  const groups = {};
  for (const [name, owner] of Object.entries(users)) {
    groups[name] = await prisma.vocabularyGroup.create({
      data: {
        ownerId: owner.id, name, sourceLanguage: "JAPANESE", targetLanguage: "ENGLISH",
        entries: { create: { source: "source", target: "target" } },
      },
    });
  }
  const tokens = {};
  for (const username of ["admin", "moderator", "general", "legacy-admin", "unassignedModerator", "unassignedGeneral"]) {
    const response = await fetch(`${base}/api/auth/login`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password: "disposable-test-password" }),
    });
    assert.equal(response.status, 201);
    tokens[username] = (await response.json()).access_token;
  }
  const request = (username, method, route, body) => fetch(`${base}/api${route}`, {
    method,
    headers: {
      authorization: `Bearer ${tokens[username]}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const list = async (username) => {
    const response = await request(username, "GET", "/vocabulary");
    assert.equal(response.status, 200);
    return response.json();
  };
  const names = (rows) => rows.map((row) => row.name).sort();
  const updatePolicy = async (change) => {
    const response = await request("admin", "GET", "/admin/access-policy");
    assert.equal(response.status, 200);
    const policy = await response.json();
    change(policy);
    const updated = await request("admin", "PATCH", "/admin/access-policy", policy);
    assert.equal(updated.status, 200);
  };

  await t.test("legacy configured administrators keep administrator scope and their groups stay protected", async () => {
    const response = await request("legacy-admin", "GET", "/profile");
    assert.equal(response.status, 200);
    const profile = await response.json();
    assert.equal(profile.accessPolicy.role, "ADMINISTRATOR");
    assert.equal(profile.accessLevel, "ADMINISTRATOR");
    const generalProfile = await (await request("general", "GET", "/profile")).json();
    assert.equal(generalProfile.accessPolicy.role, "GENERAL");
    assert.equal(generalProfile.isAdmin, false);
    assert.equal((await list("moderator")).some((group) => group.id === groups["legacy-admin"].id), false);
    assert.equal((await request("moderator", "PATCH", `/vocabulary/${groups["legacy-admin"].id}`, { name: "forbidden" })).status, 404);
    assert.deepEqual(names(await list("legacy-admin")), Object.keys(groups).sort());
  });

  await t.test("shared reads include legacy general accounts but never expose administrator groups to moderators", async () => {
    const moderator = await list("moderator");
    assert.deepEqual(names(moderator), ["general", "legacy", "moderator", "otherBase", "unassignedGeneral", "unassignedModerator"]);
    assert.equal(moderator.find((group) => group.id === groups.legacy.id).canEdit, true);
    assert.equal(moderator.find((group) => group.id === groups.otherBase.id).canEdit, false);
    assert.deepEqual(names(await list("general")), Object.keys(groups).sort());
  });

  const job = await prisma.translationJob.create({ data: {
    ownerId: users.moderator.id, fileName: "test.xlsx", fileSize: 1,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    sourceLanguage: "JAPANESE", targetLanguage: "ENGLISH", selectedSheets: ["Sheet1"],
    availableSheets: ["Sheet1"], sourcePath: path.join(scratch, "test.xlsx"),
  } });
  await t.test("translation settings accept shared groups and reject mismatched languages", async () => {
    const select = (body) => request("moderator", "PATCH", `/jobs/${job.id}/settings`, body);
    assert.equal((await select({ vocabularyGroupId: groups.legacy.id })).status, 200);
    assert.equal((await select({ vocabularyGroupId: groups.admin.id })).status, 400);
    assert.equal((await select({ vocabularyGroupId: groups["legacy-admin"].id })).status, 400);
    assert.equal((await select({ targetLanguage: "CHINESE", vocabularyGroupId: groups.legacy.id })).status, 400);
    assert.equal((await select({ vocabularyGroupId: groups.otherBase.id })).status, 200);
  });

  await updatePolicy((policy) => { policy.vocabularySharingAcrossBases = false; });
  await t.test("disabling sharing isolates Bases and unassigned accounts without allowing unauthorized edits", async () => {
    assert.deepEqual(names(await list("moderator")), ["general", "legacy", "moderator"]);
    assert.deepEqual(names(await list("general")), ["admin", "general", "legacy", "legacy-admin", "moderator"]);
    assert.deepEqual(names(await list("unassignedModerator")), ["unassignedModerator"]);
    assert.deepEqual(names(await list("unassignedGeneral")), ["unassignedGeneral"]);
    assert.equal((await request("moderator", "PATCH", `/vocabulary/${groups.legacy.id}`, { name: "legacy edited" })).status, 200);
    assert.equal((await request("moderator", "PATCH", `/vocabulary/${groups.admin.id}`, { name: "forbidden" })).status, 404);
    assert.equal((await request("moderator", "PATCH", `/vocabulary/${groups.otherBase.id}`, { name: "forbidden" })).status, 404);
    assert.equal((await request("general", "PATCH", `/vocabulary/${groups.moderator.id}`, { name: "forbidden" })).status, 404);
    assert.equal((await request("moderator", "POST", `/jobs/${job.id}/start`)).status, 400);
  });

  await app.close();
  ({ base, prisma } = await start());
  await t.test("policy and Base changes continue to apply after API restart", async () => {
    assert.deepEqual(names(await list("moderator")), ["general", "legacy edited", "moderator"]);
    await prisma.user.update({ where: { id: users.general.id }, data: { baseId: baseB.id } });
    assert.deepEqual(names(await list("general")), ["general", "otherBase"]);
    await updatePolicy((policy) => { policy.roles.GENERAL.vocabularyRead = false; });
    assert.equal((await request("general", "GET", "/vocabulary")).status, 403);
  });

  await t.test("the last legacy administrator cannot be demoted", async () => {
    await prisma.user.update({ where: { id: users.admin.id }, data: { accessLevel: "GENERAL" } });
    try {
      const response = await request("legacy-admin", "PATCH", `/admin/users/${users["legacy-admin"].id}`, { accessLevel: "GENERAL" });
      assert.equal(response.status, 400);
      assert.equal((await prisma.user.findUnique({ where: { id: users["legacy-admin"].id } })).accessLevel, null);
    } finally {
      await prisma.user.update({ where: { id: users["legacy-admin"].id }, data: { accessLevel: null } });
      await prisma.user.update({ where: { id: users.admin.id }, data: { accessLevel: "ADMINISTRATOR" } });
    }
  });

  await t.test("legacy administrators count toward the last-administrator safeguard", async () => {
    const changeRole = (actor, user, accessLevel) =>
      request(actor, "PATCH", `/admin/users/${user.id}`, { accessLevel });

    assert.equal((await changeRole("legacy-admin", users.admin, "GENERAL")).status, 200);
    assert.equal((await changeRole("legacy-admin", users["legacy-admin"], "GENERAL")).status, 400);
    assert.equal((await prisma.user.findUnique({ where: { id: users["legacy-admin"].id } })).accessLevel, null);

    assert.equal((await changeRole("legacy-admin", users.admin, "ADMINISTRATOR")).status, 200);
    assert.equal((await changeRole("admin", users["legacy-admin"], "GENERAL")).status, 200);
    const profile = await (await request("legacy-admin", "GET", "/profile")).json();
    assert.equal(profile.accessPolicy.role, "GENERAL");
    assert.equal(profile.isAdmin, false);
  });
});
