const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { ForbiddenException, ConflictException } = require("@nestjs/common");
const { InstallationService } = require("../../../dist/modules/authentication/installation.service");

function fakePrisma(initialized = false) {
  const calls = { transactions: 0, updates: 0, creates: 0 };
  return {
    calls,
    installation: { findFirst: async () => initialized ? null : { id: "default", initialized: false } },
    $transaction: async (callback) => {
      calls.transactions++;
      return callback({
        installation: { updateMany: async () => { calls.updates++; return { count: initialized ? 0 : 1 }; } },
        base: { upsert: async () => ({ id: "base-id" }) },
        user: { create: async () => { calls.creates++; return {}; } },
      });
    },
  };
}

test("first setup rejects invalid installer secrets before claiming the installation", async () => {
  const prisma = fakePrisma();
  const service = new InstallationService(prisma);
  assert.equal(await service.required(), true);
  await assert.rejects(service.initialize({ secret: "incorrect", username: "admin" }), ForbiddenException);
  assert.deepEqual(prisma.calls, { transactions: 0, updates: 0, creates: 0 });
});

test("first setup reports an already initialized database", async () => {
  const prisma = fakePrisma(true);
  const service = new InstallationService(prisma);
  assert.equal(await service.required(), false);
  await assert.rejects(service.initialize({ secret: "unused" }), ConflictException);
  assert.deepEqual(prisma.calls, { transactions: 0, updates: 0, creates: 0 });
});

test("first setup replaces an existing secret path without overwriting linked files", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "translator-installation-test-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const otherFile = path.join(directory, "other-file");
  const secretPath = path.join(directory, "translator-initial-secret");
  await fs.writeFile(otherFile, "preserve this file", { mode: 0o644 });
  await fs.link(otherFile, secretPath);

  const first = new InstallationService(fakePrisma());
  first.path = secretPath;
  await first.onModuleInit();
  assert.ok((await fs.readFile(otherFile, "utf8")) === "preserve this file", "The linked file must remain unchanged.");
  const firstSecret = await fs.readFile(secretPath, "utf8");
  assert.match(firstSecret, /^[a-f0-9]{64}$/);
  if (process.platform !== "win32") {
    assert.equal((await fs.stat(secretPath)).mode & 0o077, 0);
  }

  const restarted = new InstallationService(fakePrisma());
  restarted.path = secretPath;
  await restarted.onModuleInit();
  assert.ok((await fs.readFile(secretPath, "utf8")) !== firstSecret);
  assert.ok((await fs.readFile(otherFile, "utf8")) === "preserve this file", "The linked file must remain unchanged.");
});