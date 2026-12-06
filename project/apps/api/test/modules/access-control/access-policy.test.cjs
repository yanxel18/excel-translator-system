const { test } = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException, ServiceUnavailableException } = require("@nestjs/common");
const {
  AccessPolicyService,
  DEFAULT_ACCESS_POLICY,
} = require("../../../dist/modules/access-control/access-policy.service");

function fixture() {
  const audits = [];
  let row = { id: "default", version: 1, permissions: structuredClone(DEFAULT_ACCESS_POLICY) };
  let stale = false;
  const accessPolicy = {
    findUnique: async () => row,
    findUniqueOrThrow: async () => row,
    updateMany: async ({ where, data }) => {
      if (stale || row.version !== where.version) return { count: 0 };
      row = { ...row, permissions: data.permissions, version: row.version + data.version.increment };
      return { count: 1 };
    },
  };
  const managementAudit = { create: async ({ data }) => audits.push(data) };
  const prisma = {
    accessPolicy,
    user: { findUnique: async () => ({ accessLevel: "GENERAL" }) },
    managementAudit,
    $transaction: async (callback) => callback({ accessPolicy, managementAudit }),
  };
  return { service: new AccessPolicyService(prisma), audits, row: () => row, stale: (value) => { stale = value; } };
}

test("policy defaults preserve the current role contract and allow configured sharing", async () => {
  const { service } = fixture();
  const policy = await service.get();
  assert.equal(policy.roles.ADMINISTRATOR.systemAdmin, true);
  assert.equal(policy.roles.MODERATOR.vocabularyEdit, true);
  assert.equal(policy.roles.GENERAL.vocabularyEdit, false);
  assert.equal(policy.vocabularySharingAcrossBases, true);
});

test("a missing policy table fails closed for protected operations", async () => {
  for (const meta of [{ table: "AccessPolicy" }, undefined]) {
    const service = new AccessPolicyService({
      accessPolicy: { findUnique: async () => { throw { code: "P2021", meta }; } },
      user: { findUnique: async () => ({ accessLevel: "GENERAL" }) },
    });
    for (const operation of [
      () => service.get(),
      () => service.allows("GENERAL", "jobs"),
      () => service.forUser("user-id"),
      () => service.require("user-id", "vocabularyRead"),
    ]) {
      await assert.rejects(operation, (error) =>
        error instanceof ServiceUnavailableException && /policy/i.test(error.message));
    }
  }
});

test("missing policy rows fail closed and unrelated database errors propagate", async () => {
  const missing = new AccessPolicyService({ accessPolicy: { findUnique: async () => null } });
  await assert.rejects(missing.get(), ServiceUnavailableException);
  const failure = new Error("database unavailable");
  const unavailable = new AccessPolicyService({
    accessPolicy: { findUnique: async () => { throw failure; } },
  });
  await assert.rejects(unavailable.get(), (error) => error === failure);
});

test("a valid update persists by version and writes an audit record", async () => {
  const { service, audits, row } = fixture();
  const initial = await service.get();
  const nextInput = structuredClone(initial);
  nextInput.roles.MODERATOR.vocabularyEdit = false;
  nextInput.vocabularySharingAcrossBases = false;
  const saved = await service.update("admin-id", nextInput);
  assert.equal(saved.version, 2);
  assert.equal(row().permissions.roles.MODERATOR.vocabularyEdit, false);
  assert.equal(row().permissions.vocabularySharingAcrossBases, false);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].actorId, "admin-id");
  assert.equal(audits[0].action, "ACCESS_POLICY_UPDATED");
});

test("validation rejects unknown, missing, and lockout-producing policy changes", async () => {
  const { service } = fixture();
  const policy = await service.get();
  await assert.rejects(service.update("admin-id", { ...policy, extra: true }), BadRequestException);
  const missing = structuredClone(policy);
  delete missing.roles.GENERAL.jobs;
  await assert.rejects(service.update("admin-id", missing), BadRequestException);
  const locked = structuredClone(policy);
  locked.roles.ADMINISTRATOR.systemSettings = false;
  await assert.rejects(service.update("admin-id", locked), BadRequestException);
});

test("a stale concurrent policy write fails without recording an audit", async () => {
  const { service, audits, stale } = fixture();
  const policy = await service.get();
  stale(true);
  await assert.rejects(service.update("admin-id", policy), ConflictException);
  assert.equal(audits.length, 0);
});

test("missing or unknown effective permissions are denied", async () => {
  const { service, row } = fixture();
  assert.equal(await service.allows("GENERAL", "vocabularyEdit"), false);
  assert.equal(await service.allows("GENERAL", "not-a-capability"), false);
  delete row().permissions.roles.GENERAL.jobs;
  assert.equal(await service.allows("GENERAL", "jobs"), false);
});
