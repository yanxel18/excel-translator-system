const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const { Test } = require("@nestjs/testing");
const { AccessPolicyService, DEFAULT_ACCESS_POLICY } = require("../../../dist/modules/access-control/access-policy.service");
const { JwtAuthGuard } = require("../../../dist/modules/authentication/jwt-auth.guard");
const { AdminAuthGuard } = require("../../../dist/modules/authentication/admin-auth.guard");
const { CreateJobsGuard } = require("../../../dist/modules/access-control/create-jobs.guard");
const { ForbiddenException } = require("@nestjs/common");

const id = "11111111-1111-4111-8111-111111111111";
const routes = [
  ["GET", "/history", "jobs"],
  ["GET", "/jobs/history", "jobs"],
  ["GET", `/jobs/${id}/preview`, "jobs"],
  ["GET", `/jobs/${id}/preview-file`, "jobs"],
  ["DELETE", `/jobs/${id}`, "jobs"],
  ["PATCH", "/profile", "profile", { fullName: "Example" }],
  ["GET", "/jobs", "jobs"],
  ["GET", `/jobs/${id}`, "jobs"],
  ["PATCH", `/jobs/${id}/settings`, "jobs", {}],
  ["PUT", `/jobs/${id}/cancel`, "jobs"],
  ["GET", `/jobs/${id}/download`, "jobs"],
  ["POST", `/jobs/${id}/start`, "jobs"],
  ["POST", `/jobs/${id}/start`, "createJobs"],
  ["POST", `/jobs/${id}/retry`, "jobs"],
  ["POST", `/jobs/${id}/retry`, "createJobs"],
  ["GET", "/notifications", "notices"],
  ["GET", "/notifications/unread-count", "notices"],
  ["PATCH", `/notifications/${id}/read`, "notices"],
  ["GET", "/maintenance-notice", "notices"],
  ["GET", `/progress/${id}`, "jobs"],
  ["POST", `/progress/${id}/save`, "jobs", {}],
  ["POST", `/progress/${id}/recover`, "jobs"],
];

test("HTTP job, profile, notice and progress routes enforce the effective policy before accessing data", async () => {
  const permissions = structuredClone(DEFAULT_ACCESS_POLICY);
  let calls = 0;
  let policyTableMissing = false;
  const data = new Proxy({}, {
    get: (_target, property) => property === "then" ? undefined : () => {
      calls++;
      return { stream: Readable.from(["workbook"]), size: 8, fileName: "example.xlsx" };
    },
  });
  const prisma = {
    user: { findUnique: async () => ({ accessLevel: "GENERAL" }) },
    accessPolicy: { findUnique: async () => {
      if (policyTableMissing) throw { code: "P2021", meta: { table: "AccessPolicy" } };
      return { version: 1, permissions };
    } },
    translationJob: { findFirst: async ({ where }) => {
      calls++;
      assert.equal(where.ownerId, id);
      return { id };
    } },
  };
  const policies = new AccessPolicyService(prisma);
  const controllers = [
    require("../../../dist/modules/product-surfaces/product-surfaces.controller").ProductSurfacesController,
    require("../../../dist/modules/job-management/job-management.controller").JobManagementController,
    require("../../../dist/modules/notifications/notifications.controller").NotificationsController,
    require("../../../dist/modules/maintenance/maintenance.controller").MaintenanceNoticeController,
    require("../../../dist/modules/progress-tracking/progress-tracking.controller").ProgressTrackingController,
  ];
  const dependencies = new Set(controllers.flatMap(controller =>
    Reflect.getMetadata("design:paramtypes", controller)));
  const moduleRef = await Test.createTestingModule({
    controllers,
    providers: [...dependencies].map(dependency => ({
      provide: dependency,
      useValue: dependency === AccessPolicyService ? policies :
        dependency.name === "PrismaService" ? prisma :
          dependency.name === "KeycloakVerifierService" ? { getSettings: async () => ({ mode: "LOCAL" }) } : data,
    })),
  }).overrideGuard(JwtAuthGuard).useValue({
    canActivate: context => {
      context.switchToHttp().getRequest().user = { userId: id, signInMethod: "LOCAL" };
      return true;
    },
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.listen(0, "127.0.0.1");
  try {
    const base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
    for (const [method, path, capability, body] of routes) {
      const request = () => fetch(base + path, {
        method,
        ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      });
      permissions.roles.GENERAL[capability] = false;
      calls = 0;
      const denied = await request();
      assert.equal(denied.status, 403, `${method} ${path}: denied ${capability}`);
      await denied.text();
      assert.equal(calls, 0, `${method} ${path}: no data access on denial`);
      permissions.roles.GENERAL[capability] = true;
      const allowed = await request();
      assert.ok(allowed.ok, `${method} ${path}: allowed ${capability}, status ${allowed.status}`);
      await allowed.text();
      assert.ok(calls > 0, `${method} ${path}: permitted operation reached its service`);
    }
    policyTableMissing = true;
    for (const path of ["/history", "/notifications", `/jobs/${id}/preview`]) {
      calls = 0;
      const unavailable = await fetch(base + path);
      assert.equal(unavailable.status, 503, `GET ${path}: missing policy is unavailable`);
      await unavailable.text();
      assert.equal(calls, 0, `GET ${path}: no data access without the policy table`);
    }
  } finally {
    await app.close();
  }
});

test("admin and upload guards distinguish settings, administration and policy ownership", async () => {
  const permissions = structuredClone(DEFAULT_ACCESS_POLICY);
  const policies = new AccessPolicyService({
    user: { findUnique: async () => ({ accessLevel: "GENERAL" }) },
    accessPolicy: { findUnique: async () => ({ version: 1, permissions }) },
  });
  const admin = new AdminAuthGuard(policies);
  const context = (path, isAdmin = false) => ({
    switchToHttp: () => ({ getRequest: () => ({ user: { userId: id, isAdmin }, route: { path } }) }),
  });
  for (const path of ["admin/application-settings", "admin/maintenance-schedule", "oidc/settings", "email/settings"]) {
    permissions.roles.GENERAL.systemSettings = false;
    await assert.rejects(admin.canActivate(context(path)), ForbiddenException);
    permissions.roles.GENERAL.systemSettings = true;
    assert.equal(await admin.canActivate(context(path)), true);
  }
  await assert.rejects(admin.canActivate(context("admin/users")), ForbiddenException);
  permissions.roles.GENERAL.systemAdmin = true;
  assert.equal(await admin.canActivate(context("admin/users")), true);
  await assert.rejects(admin.canActivate(context("admin/access-policy")), ForbiddenException);
  assert.equal(await admin.canActivate(context("admin/access-policy", true)), true);
  permissions.roles.ADMINISTRATOR.systemSettings = false;
  await assert.rejects(admin.canActivate(context("admin/access-policy", true)), ForbiddenException);
  const upload = new CreateJobsGuard(policies);
  assert.equal(await upload.canActivate(context("upload")), true);
  permissions.roles.GENERAL.createJobs = false;
  await assert.rejects(upload.canActivate(context("upload")), ForbiddenException);
});
