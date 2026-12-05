const { test } = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException } = require("@nestjs/common");
const { ProductSurfacesResolver } = require("../../../dist/modules/product-surfaces/graphql.resolver");

const id = "d5a04720-d839-4d8c-bfc2-d6310970bca1";
const context = { req: { user: { userId: "user-id" } } };

function resolverDenied(capability) {
  const calls = [];
  const surfaces = {
    history: async () => calls.push("history"),
    preview: async () => calls.push("preview"),
    downloadUrl: async () => calls.push("downloadUrl"),
    deleteHistoryItem: async () => calls.push("deleteHistoryItem"),
    updateProfile: async () => calls.push("updateProfile"),
  };
  const notifications = {
    list: async () => calls.push("notifications"),
    markRead: async () => calls.push("markRead"),
  };
  const policies = {
    require: async (_actor, requested) => {
      assert.equal(requested, capability);
      throw new ForbiddenException("This capability is disabled by access policy.");
    },
  };
  return { resolver: new ProductSurfacesResolver(surfaces, notifications, policies), calls };
}

test("GraphQL job surfaces enforce jobs permission without invoking owner-scoped services", async () => {
  const actions = [
    (resolver) => resolver.history(context),
    (resolver) => resolver.preview(context, id, "translated"),
    (resolver) => resolver.downloadUrl(context, id),
    (resolver) => resolver.deleteHistoryItem(context, id),
  ];
  for (const action of actions) {
    const { resolver, calls } = resolverDenied("jobs");
    await assert.rejects(action(resolver), ForbiddenException);
    assert.deepEqual(calls, []);
  }
});

test("GraphQL profile and notification operations enforce their capabilities", async () => {
  const { resolver: profileResolver, calls: profileCalls } = resolverDenied("profile");
  await assert.rejects(profileResolver.updateProfile(context, "Name", "name@example.com"), ForbiddenException);
  assert.deepEqual(profileCalls, []);

  for (const action of [
    (resolver) => resolver.notifications(context),
    (resolver) => resolver.markNotificationRead(context, id),
  ]) {
    const { resolver, calls } = resolverDenied("notices");
    await assert.rejects(action(resolver), ForbiddenException);
    assert.deepEqual(calls, []);
  }
});
