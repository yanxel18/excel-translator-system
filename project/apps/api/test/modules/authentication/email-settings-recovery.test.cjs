const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ForbiddenException } = require("@nestjs/common");
const { EmailSettingsService } = require("../../../dist/modules/authentication/email-settings.service");
const { AuthenticationService } = require("../../../dist/modules/authentication/authentication.service");
const { createHash } = require("node:crypto");

test("SMTP settings encrypt saved credentials and never return them", async () => {
  process.env.JWT_SECRET = "test-encryption-secret";
  const store = { value: null };
  const prisma = { smtpSettings: {
    findUnique: async () => store.value,
    upsert: async ({ create, update }) => { store.value = { ...(store.value || create), ...update }; return store.value; },
  } };
  const service = new EmailSettingsService(prisma);
  const templates = Object.fromEntries(["en", "ja", "zh"].map((locale) => [locale, { subject: "Reset", body: "{{name}} {{resetUrl}}" }]));
  const result = await service.update({ enabled: true, host: "smtp.example.test", port: 587, secure: false, username: "mailer", password: "secret", fromAddress: "noreply@example.test", fromName: "", templates });
  assert.equal(result.hasPassword, true);
  assert.equal("password" in result, false);
  assert.notEqual(store.value.passwordCiphertext, "secret");
  assert.equal(await service.get().then((settings) => settings.host), "smtp.example.test");
  await assert.rejects(service.update({ enabled: true, host: "smtp.test", port: 25, secure: false, fromAddress: "sender@test.com", templates: { ...templates, extra: {} } }), BadRequestException);
});

test("OIDC password recovery is explicitly routed to the administrator", async () => {
  const auth = new AuthenticationService({}, {}, { getSettings: async () => ({ mode: "OIDC" }) }, {}, {});
  await assert.rejects(auth.requestPasswordReset({ email: "person@example.test", language: "en" }), ForbiddenException);
  await assert.rejects(auth.resetPassword({ token: "x".repeat(40), newPassword: "a-long-password-123" }), ForbiddenException);
});

test("SMTP failure does not reveal whether a local account exists", async () => {
  process.env.LOCAL_AUTH_ENABLED = "true";
  let existing = false;
  let removed = false;
  const prisma = {
    user: { findFirst: async () => existing ? { id: "u1", email: "person@example.test", username: "person", enabled: true, passwordHash: "hash" } : null },
    passwordResetToken: { count: async () => 0, create: async () => {}, deleteMany: async () => { removed = true; } },
  };
  const service = new AuthenticationService({}, prisma, { getSettings: async () => ({ mode: "LOCAL" }) }, {}, { sendPasswordReset: async () => { throw new Error("SMTP unavailable"); } });
  const request = { email: "person@example.test", language: "en" };
  const unknownResponse = await service.requestPasswordReset(request);
  existing = true;
  assert.deepEqual(await service.requestPasswordReset(request), unknownResponse);
  assert.deepEqual(unknownResponse, { sent: true });
  assert.equal(removed, true);
});

test("password-reset links require HTTPS except on loopback without revealing account eligibility", async (t) => {
  const keys = ["LOCAL_AUTH_ENABLED", "PASSWORD_RESET_ORIGIN", "WEB_ORIGIN", "BASE_PATH"];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.LOCAL_AUTH_ENABLED = "true";
  process.env.WEB_ORIGIN = "https://safe.example.test";
  process.env.BASE_PATH = "/excel-convert";
  let delivered;
  let created;
  let removed;
  const warnings = [];
  const prisma = {
    user: { findFirst: async () => ({ id: "u1", email: "person@example.test", username: "person", enabled: true, passwordHash: "hash" }) },
    passwordResetToken: {
      count: async () => 0,
      create: async () => { created = true; },
      deleteMany: async () => { removed = true; },
    },
  };
  const service = new AuthenticationService({}, prisma, { getSettings: async () => ({ mode: "LOCAL" }) }, {}, {
    sendPasswordReset: async (_recipient, _language, url) => { delivered = url; },
  });
  service.logger.warn = (message) => warnings.push(message);
  const request = { email: "person@example.test", language: "en" };
  for (const [origin, allowed] of [
    ["http://app.example.test", false],
    ["http://localhost.example.test", false],
    ["http://192.168.1.10:5173", false],
    ["http://localhost:5173", true],
    ["http://127.0.0.1:5173", true],
    ["http://[::1]:5173", true],
    ["https://app.example.test", true],
  ]) {
    process.env.PASSWORD_RESET_ORIGIN = origin;
    delivered = undefined;
    created = false;
    removed = false;
    assert.deepEqual(await service.requestPasswordReset(request), { sent: true }, origin);
    if (allowed) {
      assert.equal(new URL(delivered).origin, origin);
      assert.equal(created, true);
      assert.equal(removed, false);
    } else {
      assert.equal(delivered, undefined, origin);
      assert.equal(created, false, origin);
      assert.equal(removed, false, origin);
    }
  }
  delete process.env.PASSWORD_RESET_ORIGIN;
  process.env.WEB_ORIGIN = "http://app.example.test, https://safe.example.test";
  delivered = undefined;
  created = false;
  assert.deepEqual(await service.requestPasswordReset(request), { sent: true });
  assert.equal(delivered, undefined);
  assert.equal(created, false);
  process.env.WEB_ORIGIN = "http://127.0.0.1:5173, https://safe.example.test";
  await service.requestPasswordReset(request);
  assert.equal(new URL(delivered).origin, "http://127.0.0.1:5173");
  assert.equal(warnings.length, 4);
  assert.ok(warnings.every((message) => /origin/i.test(message)));
});

test("local reset requests store only a token hash and reset once while revoking sessions", async () => {
  process.env.LOCAL_AUTH_ENABLED = "true";
  process.env.WEB_ORIGIN = "https://app.example.test";
  process.env.BASE_PATH = "/excel-convert";
  let storedToken;
  let resetUrl;
  let userUpdate;
  let claimed = false;
  const prisma = {
    user: { findFirst: async () => ({ id: "u1", email: "person@example.test", username: "person", fullName: "Person", enabled: true, passwordHash: "local-hash" }) },
    passwordResetToken: {
      count: async () => 0,
      create: async ({ data }) => { storedToken = data; },
    },
    $transaction: async (callback) => callback({
      passwordResetToken: {
        findUnique: async () => ({ ...storedToken, id: "r1", consumedAt: null, user: { id: "u1", enabled: true, passwordHash: "local-hash" } }),
        updateMany: async () => { if (claimed) return { count: 0 }; claimed = true; return { count: 1 }; },
      },
      user: { update: async ({ data }) => { userUpdate = data; } },
      managementAudit: { create: async () => ({}) },
    }),
  };
  const email = { sendPasswordReset: async (_to, _language, url) => { resetUrl = url; } };
  const service = new AuthenticationService({}, prisma, { getSettings: async () => ({ mode: "LOCAL" }) }, {}, email);
  assert.deepEqual(await service.requestPasswordReset({ email: "person@example.test", language: "en" }), { sent: true });
  const rawToken = new URL(resetUrl).searchParams.get("token");
  assert.ok(rawToken);
  assert.equal(storedToken.tokenHash, createHash("sha256").update(rawToken).digest("hex"));
  assert.equal(storedToken.tokenHash.includes(rawToken), false);
  assert.match(resetUrl, /^https:\/\/app\.example\.test\/excel-convert\/password-reset\?/);
  assert.deepEqual(await service.resetPassword({ token: rawToken, newPassword: "new-long-password-123" }), { success: true });
  assert.equal(userUpdate.sessionVersion.increment, 1);
  assert.match(userUpdate.passwordHash, /^scrypt\$/);
  await assert.rejects(service.resetPassword({ token: rawToken, newPassword: "new-long-password-456" }));
});
