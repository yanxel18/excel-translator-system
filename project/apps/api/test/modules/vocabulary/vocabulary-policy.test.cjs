const { test } = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, NotFoundException } = require("@nestjs/common");
const { VocabularyService } = require("../../../dist/modules/vocabulary/vocabulary.service");

function serviceFor(actor, policy, groups = []) {
  let listWhere;
  const prisma = {
    user: { findUnique: async () => actor },
    vocabularyGroup: {
      findMany: async ({ where }) => { listWhere = where; return groups; },
    },
  };
  const policies = {
    allows: async (level, capability) => policy.roles[level][capability],
    get: async () => policy,
  };
  return { service: new VocabularyService(prisma, policies), listWhere: () => listWhere };
}
const policy = {
  vocabularySharingAcrossBases: false,
  roles: {
    ADMINISTRATOR: { vocabularyRead: true, vocabularyCreate: true, vocabularyEdit: true },
    MODERATOR: { vocabularyRead: true, vocabularyCreate: true, vocabularyEdit: true },
    GENERAL: { vocabularyRead: true, vocabularyCreate: false, vocabularyEdit: false },
  },
};

test("moderator read scope is limited to own Base when sharing is off, excluding administrator groups", async () => {
  const owner = { accessLevel: "MODERATOR", baseId: "base-a", username: "moderator" };
  const groupOwner = { accessLevel: "MODERATOR", baseId: "base-a" };
  const { service, listWhere } = serviceFor(owner, policy, [{ id: "group-a", owner: groupOwner }]);
  const result = await service.list("actor-id");
  assert.deepEqual(listWhere(), { owner: {
    OR: [{ accessLevel: { not: "ADMINISTRATOR" } }, { accessLevel: null }],
    baseId: "base-a",
  } });
  assert.equal(result[0].canEdit, true);
});

test("general users see only their Base when sharing is off and cannot edit", async () => {
  const owner = { accessLevel: "GENERAL", baseId: "base-b", username: "user" };
  const groupOwner = { accessLevel: "GENERAL", baseId: "base-b" };
  const { service, listWhere } = serviceFor(owner, policy, [{ id: "group-b", owner: groupOwner }]);
  const result = await service.list("actor-id");
  assert.deepEqual(listWhere(), { owner: { baseId: "base-b" } });
  assert.equal(result[0].canEdit, false);
});

test("disabled vocabulary capabilities deny reads and group creation", async () => {
  const owner = { accessLevel: "GENERAL", baseId: "base-b", username: "user" };
  const denied = structuredClone(policy);
  denied.roles.GENERAL.vocabularyRead = false;
  const read = serviceFor(owner, denied);
  await assert.rejects(read.service.list("actor-id"), ForbiddenException);
  const create = serviceFor(owner, policy);
  await assert.rejects(
    create.service.createGroup("actor-id", { name: "Terms", sourceLanguage: "en", targetLanguage: "ja" }),
    ForbiddenException,
  );
  await assert.rejects(read.service.createGroup("actor-id", {}), ForbiddenException);
});

test("cross-Base sharing widens reads without widening edit rights", async () => {
  const shared = { ...structuredClone(policy), vocabularySharingAcrossBases: true };
  const general = serviceFor({ accessLevel: "GENERAL", baseId: "base-b", username: "user" }, shared,
    [{ id: "other-base", ownerId: "someone", owner: { accessLevel: "MODERATOR", baseId: "base-a" } }]);
  const generalGroups = await general.service.list("actor-id");
  assert.deepEqual(general.listWhere(), {});
  assert.equal(generalGroups[0].canEdit, false);

  const moderator = serviceFor({ accessLevel: "MODERATOR", baseId: "base-b", username: "moderator" }, shared,
    [{ id: "other-base", ownerId: "someone", owner: { accessLevel: "MODERATOR", baseId: "base-a" } }]);
  const moderatorGroups = await moderator.service.list("actor-id");
  assert.deepEqual(moderator.listWhere(), { owner: {
    OR: [{ accessLevel: { not: "ADMINISTRATOR" } }, { accessLevel: null }],
  } });
  assert.equal(moderatorGroups[0].canEdit, false);
});

test("vocabulary edits are limited to the actor's Base and never reach administrator-owned groups", async () => {
  const groups = {
    sameBase: { ownerId: "peer", owner: { accessLevel: "GENERAL", baseId: "base-a" } },
    otherBase: { ownerId: "peer", owner: { accessLevel: "GENERAL", baseId: "base-b" } },
    adminOwned: { ownerId: "admin", owner: { accessLevel: "ADMINISTRATOR", baseId: "base-a" } },
  };
  const serviceAs = (actor) => {
    let deleted = 0;
    const prisma = {
      user: { findUnique: async () => actor },
      vocabularyGroup: {
        findUnique: async ({ where, select }) => (select ? groups[where.id] : { id: where.id }),
        delete: async () => { deleted++; },
      },
    };
    const policies = { allows: async (level, capability) => policy.roles[level][capability] };
    return { service: new VocabularyService(prisma, policies), deleted: () => deleted };
  };
  const moderator = serviceAs({ accessLevel: "MODERATOR", baseId: "base-a", username: "moderator" });
  assert.deepEqual(await moderator.service.deleteGroup("sameBase", "actor-id"), { ok: true });
  await assert.rejects(moderator.service.deleteGroup("otherBase", "actor-id"), NotFoundException);
  await assert.rejects(moderator.service.deleteGroup("adminOwned", "actor-id"), NotFoundException);
  assert.equal(moderator.deleted(), 1);

  const general = serviceAs({ accessLevel: "GENERAL", baseId: "base-a", username: "user" });
  await assert.rejects(general.service.deleteGroup("sameBase", "actor-id"), NotFoundException);
  assert.equal(general.deleted(), 0);

  const administrator = serviceAs({ accessLevel: "ADMINISTRATOR", baseId: null, username: "admin" });
  assert.deepEqual(await administrator.service.deleteGroup("adminOwned", "actor-id"), { ok: true });
});
