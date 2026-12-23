import { test, expect, signIn } from "../../support/test";
const api = process.env.API_BASE_URL || "http://localhost:5173/api";
const entries = Array.from({ length: 15 }, (_, index) => ({
  id: `notice-${index}`,
  jobId: "job-1",
  type: index % 2 ? "COMPLETED" : "FAILED",
  title: `Workbook update ${index}`,
  message: "Your workbook translation has an update.",
  isRead: false,
  createdAt: new Date(Date.UTC(2026, 10, 11, 10, 0, index)).toISOString(),
}));

test("notification scrolling loads older entries and selection opens the highlighted full-page item", async ({
  page,
}) => {
  let olderRequests = 0;
  await page.route(`${api}/**`, async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(new URL(api).pathname, "");
    let body: unknown = [];
    if (path === "/auth/oidc/config")
      body = {
        mode: "LOCAL",
        enabled: false,
        url: "",
        realm: "",
        clientId: "",
      };
    else if (path === "/profile") body = { id: "notice-user", username: "notice-user", isAdmin: false };
    else if (path === "/auth/login")
      body = { access_token: "notification-test" };
    else if (path === "/notifications/unread-count") body = { count: 15 };
    else if (path === "/notifications") {
      if (url.searchParams.has("cursor")) {
        olderRequests++;
        body = { data: entries.slice(10), nextCursor: null };
      } else body = { data: entries.slice(0, 10), nextCursor: "older" };
    } else if (path.endsWith("/read")) body = { ok: true };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/excel-convert/");
  await signIn(page);
  await page.getByRole("button", { name: "Open notifications" }).click();
  await expect(
    page.getByText("Workbook update 0", { exact: true }),
  ).toBeVisible();
  const viewport = page.locator(
    ".notification-popover .mantine-ScrollArea-viewport",
  );
  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect.poll(() => olderRequests).toBeGreaterThan(0);
  await page.getByText("Workbook update 12", { exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Notifications", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".notification-selected")).toContainText(
    "Workbook update 12",
  );
  await expect(page.locator(".notification-selected")).toBeFocused();
});

test("notification preview retries a failed initial request", async ({
  page,
}) => {
  let fail = true;
  await page.route(`${api}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.replace(new URL(api).pathname, "");
    if (path === "/notifications" && fail)
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Temporary feed failure" }),
      });
    const body =
      path === "/auth/oidc/config"
        ? { mode: "LOCAL", enabled: false, url: "", realm: "", clientId: "" }
        : path === "/profile"
          ? { id: "notice-user", username: "notice-user", isAdmin: false }
        : path === "/auth/login"
          ? { access_token: "notification-test" }
          : path === "/notifications/unread-count"
            ? { count: 1 }
            : path === "/notifications"
              ? { data: entries.slice(0, 1), nextCursor: null }
              : [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/excel-convert/");
  await signIn(page);
  await page.getByRole("button", { name: "Open notifications" }).click();
  await expect(
    page.getByRole("dialog", { name: "Notifications" }).getByRole("alert"),
  ).toContainText("Temporary feed failure");
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByText("Workbook update 0", { exact: true }),
  ).toBeVisible();
});

test("notification page searches and filters by severity, groups the results, and deletes the shown items", async ({
  page,
}) => {
  const now = Date.now();
  const severityEntries = [
    ["danger", "JOB_FAILED", "Failed workbook payment review", "danger-1", false],
    ["danger", "JOB_FAILED", "Production workbook failed", "danger-2", true],
    ["warning", "JOB_CANCELLED", "Storage quota warning", "warning-1", false],
    ["warning", "JOB_CANCELLED", "Translation retry warning", "warning-2", true],
    ["success", "JOB_COMPLETED", "Production workbook complete", "success-1", false],
    ["success", "JOB_COMPLETED", "Monthly report complete", "success-2", true],
    ["info", "JOB_PROGRESS", "New team member joined", "info-1", true],
    ["info", "JOB_QUEUED", "API rate limit schedule", "info-2", true],
  ].map(([_, type, title, id, isRead], index) => ({
    id,
    jobId: null,
    type,
    title,
    message: `${title} details are ready to review.`,
    isRead,
    createdAt: new Date(now - index * 60 * 60 * 1000).toISOString(),
  }));
  const deleted: string[] = [];
  let feed = severityEntries;
  await page.route(`${api}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(new URL(api).pathname, "");
    if (request.method() === "DELETE") {
      const id = decodeURIComponent(path.split("/").at(-1) || "");
      deleted.push(id);
      feed = feed.filter((item) => item.id !== id);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    }
    const body =
      path === "/auth/oidc/config"
        ? { mode: "LOCAL", enabled: false, url: "", realm: "", clientId: "" }
        : path === "/profile"
          ? { id: "notice-user", username: "notice-user", isAdmin: false }
          : path === "/auth/login"
            ? { access_token: "notification-test" }
            : path === "/notifications/unread-count"
              ? { count: 3 }
              : path === "/notifications"
                ? { data: feed, nextCursor: null, total: feed.length }
                : path.endsWith("/read")
                  ? { ok: true }
                  : [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/excel-convert/");
  await signIn(page);
  await page.getByRole("button", { name: "Open notifications" }).click();
  await page.getByRole("button", { name: "View all notifications" }).click();

  const notificationsPage = page.locator(".notifications-page");
  await expect(notificationsPage.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await expect(notificationsPage.getByText("8 shown", { exact: true })).toBeVisible();
  await expect(notificationsPage.getByText("3 unread", { exact: true })).toBeVisible();
  await notificationsPage.getByRole("combobox", { name: "Status filter" }).click();
  await page.getByRole("option", { name: "Danger (2)" }).click();
  await expect(notificationsPage.getByText("2 shown", { exact: true })).toBeVisible();
  await expect(notificationsPage.getByText("Failed workbook payment review", { exact: true })).toBeVisible();
  await expect(notificationsPage.getByText("Success", { exact: true })).toHaveCount(0);

  await notificationsPage.getByRole("combobox", { name: "Group by" }).click();
  await page.getByRole("option", { name: "Flat" }).click();
  await expect(notificationsPage.getByRole("heading", { name: "Danger", exact: true })).toHaveCount(0);

  await notificationsPage.getByRole("combobox", { name: "Status filter" }).click();
  await page.getByRole("option", { name: "All types (8)" }).click();
  await notificationsPage.getByRole("searchbox", { name: "Search notifications" }).fill("rate limit");
  await expect(notificationsPage.getByText("1 shown", { exact: true })).toBeVisible();
  await expect(notificationsPage.getByText("API rate limit schedule", { exact: true })).toBeVisible();
  await notificationsPage.getByRole("button", { name: "Delete shown" }).click();
  await expect.poll(() => deleted).toEqual(["info-2"]);
  await expect(notificationsPage.getByText("No matching notifications.", { exact: true })).toBeVisible();
});

test("deleting an entire loaded notification page reloads older results", async ({
  page,
}) => {
  let feed = Array.from({ length: 12 }, (_, index) => ({
    id: `notification-${index}`,
    jobId: null,
    type: index < 10 ? "JOB_PROGRESS" : "JOB_COMPLETED",
    title: index < 10 ? `Current notification ${index}` : `Older notification ${index}`,
    message: "Notification details are ready to review.",
    isRead: true,
    createdAt: new Date(Date.now() - index * 60_000).toISOString(),
  }));
  const deleted: string[] = [];
  await page.route(`${api}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(new URL(api).pathname, "");
    if (request.method() === "DELETE") {
      const id = decodeURIComponent(path.split("/").at(-1) || "");
      deleted.push(id);
      feed = feed.filter((item) => item.id !== id);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    }
    const pageItems = feed.slice(0, 10);
    const body =
      path === "/auth/oidc/config"
        ? { mode: "LOCAL", enabled: false, url: "", realm: "", clientId: "" }
        : path === "/profile"
          ? { id: "notice-user", username: "notice-user", isAdmin: false }
          : path === "/auth/login"
            ? { access_token: "notification-test" }
            : path === "/notifications/unread-count"
              ? { count: 0 }
              : path === "/notifications"
                ? {
                    data: pageItems,
                    nextCursor:
                      feed.length > pageItems.length
                        ? pageItems[pageItems.length - 1]?.id
                        : null,
                    total: feed.length,
                  }
                : path.endsWith("/read")
                  ? { ok: true }
                  : [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/excel-convert/");
  await signIn(page);
  await page.goto("/excel-convert/notifications");

  await expect(page.getByText("10 shown", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete shown" }).click();
  await expect.poll(() => deleted.length).toBe(10);
  await expect(page.getByText("Older notification 10", { exact: true })).toBeVisible();
});
