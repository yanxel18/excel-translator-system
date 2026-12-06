const test = require("node:test");
const assert = require("node:assert/strict");
const { JwtService } = require("@nestjs/jwt");
const { Test } = require("@nestjs/testing");
const { ServiceUnavailableException, UnauthorizedException } = require("@nestjs/common");
const {
  AuthenticationService,
} = require("../../../dist/modules/authentication/authentication.service");
const { AuthenticationController } = require("../../../dist/modules/authentication/authentication.controller");
const { JwtAuthGuard } = require("../../../dist/modules/authentication/jwt-auth.guard");
const { KeycloakVerifierService } = require("../../../dist/modules/authentication/keycloak-verifier.service");
const { AccessPolicyService } = require("../../../dist/modules/access-control/access-policy.service");

function fixture() {
  const user = {
    id: "user-1",
    username: "alice",
    passwordHash: null,
    enabled: true,
    sessionVersion: 0,
  };
  let payload = { sub: user.id, username: user.username, sessionVersion: 0 };
  const jwt = {
    verifyAsync: async () => payload,
    sign: (value) => JSON.stringify(value),
  };
  const prisma = {
    user: { findUnique: async () => user },
    userIdentity: { findUnique: async () => ({ user }) },
    revokedSessionToken: { findUnique: async () => null },
  };
  const keycloak = {
    verify: async () => ({ sub: "provider-id", preferred_username: "alice" }),
  };
  return {
    user,
    jwt,
    prisma,
    service: new AuthenticationService(jwt, prisma, keycloak),
    setPayload: (p) => {
      payload = p;
    },
  };
}

test("persists the current Keycloak username claim with its identity", async () => {
  const f = fixture();
  const updates = [];
  f.jwt.verifyAsync = async () => {
    throw new Error("not a local token");
  };
  f.prisma.userIdentity = {
    findUnique: async () => ({ id: "identity-1", user: f.user }),
    update: async (query) => updates.push(query),
  };

  await f.service.verifySession("provider-token");

  assert.equal(updates[0].where.id, "identity-1");
  assert.deepEqual(updates[0].data, { providerUsername: "alice" });
});

test("local sessions are rejected after disablement or session version change", async () => {
  const f = fixture();
  assert.equal((await f.service.verifySession("token")).userId, f.user.id);
  f.user.enabled = false;
  await assert.rejects(f.service.verifySession("token"));
  f.user.enabled = true;
  f.user.sessionVersion++;
  await assert.rejects(f.service.verifySession("token"));
});

test("legacy local sessions are accepted only until the first revocation", async () => {
  const f = fixture();
  f.setPayload({ sub: f.user.id, username: f.user.username });
  assert.equal((await f.service.verifySession("token")).userId, f.user.id);
  f.user.sessionVersion++;
  await assert.rejects(f.service.verifySession("token"));
});

test("disabled Keycloak identities cannot exchange or use provider tokens", async () => {
  const f = fixture();
  f.user.enabled = false;
  f.jwt.verifyAsync = async () => {
    throw new Error("not local");
  };
  await assert.rejects(f.service.verifySession("provider-token"));
  await assert.rejects(f.service.exchangeKeycloakToken("provider-token"));
});

test("new local tokens carry the persisted session version", async () => {
  const f = fixture();
  f.user.sessionVersion = 3;
  const result = await f.service.login({
    userId: f.user.id,
    username: "alice",
    isAdmin: false,
  });
  assert.equal(JSON.parse(result.access_token).sessionVersion, 3);
  f.user.enabled = false;
  await assert.rejects(
    f.service.login({ userId: f.user.id, username: "alice", isAdmin: false }),
  );
});

test("two simultaneous sign-ins receive independently revocable tokens", async (t) => {
  const { user, service } = signedFixture();
  const originalNow = Date.now;
  const now = originalNow();
  Date.now = () => now;
  t.after(() => { Date.now = originalNow; });
  const first = await service.login(user);
  const second = await service.login(user);
  assert.notEqual(first.access_token, second.access_token);
  assert.equal((await service.verifySession(first.access_token)).userId, user.userId);
  assert.equal((await service.verifySession(second.access_token)).userId, user.userId);
});

test("HTTP sign-out revokes only the authenticated token", async () => {
  const { service, jwt, user, keycloak, revoked } = signedFixture();
  const moduleRef = await Test.createTestingModule({
    controllers: [AuthenticationController],
    providers: [
      JwtAuthGuard,
      { provide: AuthenticationService, useValue: service },
      { provide: KeycloakVerifierService, useValue: keycloak },
      { provide: AccessPolicyService, useValue: {} },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.listen(0, "127.0.0.1");
  try {
    const base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
    const token = (jti) => jwt.sign({ sub: user.userId, username: user.username, sessionVersion: 0, jti });
    const first = token("first");
    const second = token("second");
    const logout = (value) => fetch(`${base}/auth/logout`, {
      method: "POST",
      ...(value ? { headers: { authorization: `Bearer ${value}` } } : {}),
    });
    const verify = async (value) => {
      const response = await fetch(`${base}/auth/verify`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: value }),
      });
      return response.json();
    };
    assert.equal((await logout()).status, 401);
    assert.equal((await logout(first)).status, 201);
    assert.equal((await verify(first)).valid, false);
    assert.equal((await verify(second)).valid, true);
    assert.equal(revoked.size, 1);
    assert.ok([...revoked.keys()].every((value) => /^[0-9a-f]{64}$/.test(value)));
    assert.ok([...revoked.values()][0].expiresAt instanceof Date);
    assert.equal((await logout(first)).status, 401);
    assert.equal((await logout(second)).status, 201);
  } finally {
    await app.close();
  }
});

test("direct provider tokens and non-expiring legacy tokens remain revoked", async () => {
  const { service, jwt, user, prisma, keycloak, revoked } = signedFixture();
  prisma.userIdentity = {
    findUnique: async () => ({ id: "identity-1", user: { id: user.userId, username: user.username, enabled: true } }),
    update: async () => ({}),
  };
  keycloak.verify = async () => ({ sub: "provider-id", preferred_username: "alice" });
  const legacy = new JwtService({ secret: "session-test-only-secret" })
    .sign({ sub: user.userId, username: user.username, sessionVersion: 0 });
  for (const token of ["provider-token", legacy]) {
    assert.equal((await service.verifySession(token)).userId, user.userId);
    await service.revokeSession(token);
    await assert.rejects(service.verifySession(token), UnauthorizedException);
  }
  await assert.rejects(service.exchangeKeycloakToken("provider-token"), UnauthorizedException);
  assert.equal(revoked.size, 2);
  assert.ok([...revoked.values()].every((value) => value.expiresAt === null));
  assert.equal((await service.verifySession(jwt.sign({ sub: user.userId, username: user.username, sessionVersion: 0 }))).userId, user.userId);
});

test("expired revocations are cleaned up without dropping active or non-expiring revocations", async () => {
  const { service, jwt, user, revoked } = signedFixture();
  revoked.set("expired", { tokenHash: "expired", expiresAt: new Date(Date.now() - 1000) });
  revoked.set("active", { tokenHash: "active", expiresAt: new Date(Date.now() + 60_000) });
  revoked.set("legacy", { tokenHash: "legacy", expiresAt: null });
  const token = jwt.sign({ sub: user.userId, username: user.username, sessionVersion: 0 });
  await service.revokeSession(token);
  assert.equal(revoked.has("expired"), false);
  assert.equal(revoked.has("active"), true);
  assert.equal(revoked.has("legacy"), true);
});

test("session-store failures fail closed with an actionable HTTP status", async () => {
  const { service, prisma, jwt, user, keycloak } = signedFixture();
  const errors = [];
  service.logger.error = (message) => errors.push(message);
  const token = jwt.sign({ sub: user.userId, username: user.username, sessionVersion: 0 });
  prisma.revokedSessionToken.findUnique = async () => { throw new Error("database details"); };
  const context = { switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: `Bearer ${token}` } }) }) };
  await assert.rejects(new JwtAuthGuard(service).canActivate(context), ServiceUnavailableException);
  await assert.rejects(new AuthenticationController(undefined, service, keycloak).verifySession({ token }), ServiceUnavailableException);
  prisma.$transaction = async () => { throw new Error("database details"); };
  await assert.rejects(service.revokeSession(token), ServiceUnavailableException);
  assert.equal(errors.length, 3);
  assert.ok(errors.every((message) => !message.includes(token) && !message.includes("database details")));
});

function signedFixture() {
  const persisted = { id: "user-1", username: "alice", enabled: true, sessionVersion: 0, accessLevel: "GENERAL" };
  const user = { userId: persisted.id, username: persisted.username, isAdmin: false, signInMethod: "LOCAL" };
  const revoked = new Map();
  const prisma = {
    user: { findUnique: async ({ where }) => where.id === persisted.id ? persisted : null },
    revokedSessionToken: {
      findUnique: async ({ where }) => revoked.get(where.tokenHash) ?? null,
      upsert: async ({ where, create }) => {
        if (!revoked.has(where.tokenHash)) revoked.set(where.tokenHash, create);
        return revoked.get(where.tokenHash);
      },
      deleteMany: async ({ where }) => {
        for (const [key, value] of revoked) {
          if (value.expiresAt && value.expiresAt <= where.expiresAt.lte) revoked.delete(key);
        }
      },
    },
    $transaction: async (callback) => callback(prisma),
  };
  const jwt = new JwtService({ secret: "session-test-only-secret", signOptions: { expiresIn: "1h" } });
  const keycloak = { getSettings: async () => ({ mode: "LOCAL" }), verify: async () => { throw new Error("invalid"); } };
  return { prisma, user, jwt, keycloak, revoked, service: new AuthenticationService(jwt, prisma, keycloak) };
}
