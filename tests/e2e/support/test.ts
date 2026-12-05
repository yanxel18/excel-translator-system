import { test as base, type Page, type Route } from "@playwright/test";

export * from "@playwright/test";

type Role = "ADMINISTRATOR" | "MODERATOR" | "GENERAL";

const DEFAULT_CAPABILITIES: Record<Role, Record<string, boolean>> = {
  ADMINISTRATOR: {
    createJobs: true, jobs: true, vocabularyRead: true, vocabularyCreate: true,
    vocabularyEdit: true, systemAdmin: true, systemSettings: true, profile: true, notices: true,
  },
  MODERATOR: {
    createJobs: true, jobs: true, vocabularyRead: true, vocabularyCreate: true,
    vocabularyEdit: true, systemAdmin: false, systemSettings: false, profile: true, notices: true,
  },
  GENERAL: {
    createJobs: true, jobs: true, vocabularyRead: true, vocabularyCreate: false,
    vocabularyEdit: false, systemAdmin: false, systemSettings: false, profile: true, notices: true,
  },
};

/**
 * The API always returns the caller's effective access policy with GET /profile.
 * Older mocked profiles predate that contract, so add the default policy for the
 * mocked role when a test has not supplied one.
 */
function withAccessPolicy(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const profile = value as Record<string, unknown>;
  if (profile.accessPolicy || typeof profile.username !== "string") return value;
  const role = (["ADMINISTRATOR", "MODERATOR", "GENERAL"] as const).find((item) => item === profile.accessLevel)
    ?? (profile.isAdmin ? "ADMINISTRATOR" : "GENERAL");
  return {
    ...profile,
    accessLevel: role,
    accessPolicy: { role, capabilities: { ...DEFAULT_CAPABILITIES[role] }, vocabularySharingAcrossBases: false },
  };
}

function profileRoute(route: Route): Route {
  const request = route.request();
  if (request.method() !== "GET" || !new URL(request.url()).pathname.endsWith("/profile")) return route;
  const fulfill = route.fulfill.bind(route);
  return new Proxy(route, {
    get(target, property) {
      if (property !== "fulfill") {
        const member = Reflect.get(target, property, target);
        return typeof member === "function" ? member.bind(target) : member;
      }
      return (options: Parameters<Route["fulfill"]>[0] = {}) => {
        if (options.json !== undefined) return fulfill({ ...options, json: withAccessPolicy(options.json) });
        if (typeof options.body === "string") {
          try {
            return fulfill({ ...options, body: JSON.stringify(withAccessPolicy(JSON.parse(options.body))) });
          } catch {
            return fulfill(options);
          }
        }
        return fulfill(options);
      };
    },
  });
}

type Handler = (route: Route, request: ReturnType<Route["request"]>) => unknown;

function wrapRoutes(target: Pick<Page, "route" | "unroute">) {
  const wrapped = new WeakMap<Handler, Handler>();
  const wrap = (handler: Handler) => {
    let result = wrapped.get(handler);
    if (!result) {
      result = (route, request) => handler(profileRoute(route), request);
      wrapped.set(handler, result);
    }
    return result;
  };
  const route = target.route.bind(target) as (...args: unknown[]) => Promise<void>;
  const unroute = target.unroute.bind(target) as (...args: unknown[]) => Promise<void>;
  target.route = ((url: unknown, handler: Handler, options?: unknown) => route(url, wrap(handler), options)) as never;
  target.unroute = ((url: unknown, handler?: Handler) => unroute(url, handler && (wrapped.get(handler) ?? handler))) as never;
}

/** Submits the local sign-in form; credentials are only meaningful to mocked APIs. */
export async function signIn(page: Page, username = "ui-test", password = "ui-test-password") {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export const test = base.extend({
  page: async ({ page }, use) => {
    wrapRoutes(page);
    wrapRoutes(page.context());
    await use(page);
  },
});
