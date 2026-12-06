import { expect, test } from "../../support/test";

const apiBaseUrl =
  process.env.API_BASE_URL || "http://localhost:3000/excel-convert";
const webBasePath = process.env.WEB_BASE_PATH || "/excel-convert/";

async function openWorkspace(
  page: import("@playwright/test").Page,
  profile = {
    id: "owner",
    username: "alice",
    fullName: null,
    email: null,
    isAdmin: true,
  },
  profileDelay = 0,
  profileFailure = false,
  locale = "en",
) {
  await page.addInitScript((initialLocale: string | null) => {
    localStorage.setItem("excel-translator-token", "shell-controls-token");
    if (initialLocale) {
      localStorage.setItem("excel-translator-locale", initialLocale);
    }
  }, locale === "en" ? null : locale);
  await page.route(`${apiBaseUrl}/**`, async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(new URL(apiBaseUrl).pathname, "");
    if (path === "/profile" && profileDelay)
      await new Promise((resolve) => setTimeout(resolve, profileDelay));
    if (path === "/profile" && profileFailure) {
      await route.fulfill({
        status: 503,
        json: { message: "Profile service unavailable." },
      });
      return;
    }
    const body =
      path === "/auth/oidc/config"
        ? { mode: "LOCAL", enabled: false, url: "", realm: "", clientId: "" }
        : path === "/auth/logout"
          ? { success: true }
        : path === "/profile"
        ? profile
        : path === "/admin/users" || path === "/admin/bases"
          ? { data: [], total: 0, page: 1, pageSize: 10 }
        : path === "/system/info"
          ? { year: 2026 }
          : path === "/notifications/unread-count"
            ? { count: 0 }
            : [];
    await route.fulfill({ json: body });
  });
  await page.goto(`${webBasePath}workspace`);
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  await expect(page.locator(".shell-account-trigger")).toBeVisible();
}

test("sidebar exposes translation, changelog, and administrator settings", async ({ page }) => {
  await openWorkspace(page);
  const rail = page.locator(".navigation-rail");
  await expect(rail.getByRole("button", { name: "Translate File" })).toHaveAttribute("aria-current", "page");
  await expect(rail.getByRole("button", { name: "System Settings" })).toBeVisible();
  await rail.getByRole("button", { name: "Changelog" }).click();
  await expect(page).toHaveURL(/\/changelog$/);
  await expect(rail.getByRole("button", { name: "Changelog" })).toHaveAttribute("aria-current", "page");
  await rail.getByRole("button", { name: "System Settings" }).click();
  await expect(page).toHaveURL(/\/settings\/users$/);
  await expect(rail.getByRole("button", { name: "System Settings" })).toHaveAttribute("aria-current", "page");
  await page.locator(".shell-account-trigger").click();
  await expect(page.getByRole("menuitem", { name: "System Settings" })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Changelog" })).toHaveCount(0);
});

test("sidebar hides administrator settings from regular users", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWorkspace(page, {
    id: "owner", username: "alice", fullName: null, email: null, isAdmin: false,
  });
  const rail = page.locator(".navigation-rail");
  await expect(rail.getByRole("button", { name: "Translate File" })).toBeVisible();
  await expect(rail.getByRole("button", { name: "Changelog" })).toBeVisible();
  // Regular users keep a System Settings entry for read-only vocabulary, but
  // never reach the administrator-only sections.
  await rail.getByRole("button", { name: "System Settings" }).click();
  await expect(page).toHaveURL(/\/settings\/vocabulary$/);
  const settingsNav = page.getByRole("navigation", { name: "System Settings" });
  await expect(settingsNav.getByRole("button", { name: "Vocabulary" })).toBeVisible();
  for (const adminSection of ["Users", "Access levels", "Bases", "Authentication", "Files & processing", "Maintenance notices", "Email settings"]) {
    await expect(settingsNav.getByRole("button", { name: adminSection })).toHaveCount(0);
  }
});

test("failed profile load exposes an accessible error and keeps account actions usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWorkspace(page, undefined, 0, true);

  const account = page.locator(".shell-account-trigger");
  await account.click();
  await expect(page.getByRole("menu")).toContainText("Profile unavailable");
  await expect(page.getByRole("menu")).not.toContainText("Email not provided");
  await expect(page.locator(".shell-account-wrap").getByRole("alert")).toContainText("Could not load profile.");
  await expect(page.getByRole("menuitem", { name: "Profile" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Profile" }).click();
  await expect(page).toHaveURL(/\/profile$/);

  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await account.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("sign-out sends the current bearer token to the API", async ({ page }) => {
  await openWorkspace(page);
  const request = page.waitForRequest((value) =>
    value.url().endsWith("/auth/logout") && value.method() === "POST");
  await page.locator(".shell-account-trigger").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  expect((await request).headers().authorization).toBe("Bearer shell-controls-token");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("an unconfirmed sign-out response warns instead of claiming server revocation", async ({ page }) => {
  await openWorkspace(page);
  await page.route(`${apiBaseUrl}/auth/logout`, (route) =>
    route.fulfill({ json: { success: false } }));
  await page.locator(".shell-account-trigger").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Your browser signed out, but the server could not revoke this session. Contact an administrator.",
  );
});

test("a rejected sign-out warns when server revocation was not confirmed", async ({ page }) => {
  await openWorkspace(page);
  await page.route(`${apiBaseUrl}/auth/logout`, (route) =>
    route.fulfill({ status: 401, json: { message: "Unauthorized" } }));
  await page.locator(".shell-account-trigger").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Your browser signed out, but the server could not revoke this session. Contact an administrator.",
  );
});

for (const [locale, signOut, warning] of [
  ["en", "Sign out", "Your browser signed out, but the server could not revoke this session. Contact an administrator."],
  ["ja", "サインアウト", "ブラウザーからサインアウトしましたが、サーバーでこのセッションを無効にできませんでした。管理者にお問い合わせください。"],
  ["zh", "退出登录", "浏览器已退出登录，但服务器无法撤销此会话。请联系管理员。"],
] as const) {
  test(`sign-out failure is visible for ${locale}`, async ({ page }) => {
    await openWorkspace(page, undefined, 0, false, locale);
    await page.route(`${apiBaseUrl}/auth/logout`, (route) =>
      route.fulfill({ status: 503, json: { message: "Unavailable" } }));
    await page.locator(".shell-account-trigger").click();
    await page.getByRole("menuitem", { name: signOut }).click();
    await expect(page.getByRole("alert")).toContainText(warning);
  });
}

for (const [locale, unavailable, error] of [
  ["ja", "プロフィールを利用できません", "プロフィールを読み込めませんでした。"],
  ["zh", "个人资料不可用", "无法加载个人资料。"],
] as const) {
  test(`profile failure is localized for ${locale}`, async ({ page }) => {
    await openWorkspace(page, undefined, 0, true, locale);
    await page.locator(".shell-account-trigger").click();
    await expect(page.getByRole("menu")).toContainText(
      unavailable,
    );
    await expect(page.locator(".shell-account-wrap").getByRole("alert")).toContainText(error);
  });
}

test("profile controls stay available while account details are loading", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openWorkspace(
    page,
    {
      id: "owner",
      username: "loading-user",
      fullName: null,
      email: null,
      isAdmin: false,
    },
    400,
  );
  const account = page.getByRole("button", { name: "Account", exact: true });
  await account.click();
  await expect(page.getByRole("menu")).toContainText("Loading profile…");
  await expect(page.getByRole("menu")).not.toContainText("Email not provided");
  await expect(page.getByRole("menuitem", { name: "Profile" })).toBeVisible();
  await expect(page.getByRole("menu")).toContainText("loading-user");
  await page.keyboard.press("Escape");
});

test("bottom-left account menu preserves profile, admin, sign-out, and theme controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openWorkspace(page);

  const account = page.getByRole("button", { name: "Account", exact: true });
  await expect(account.locator(".shell-gid-identicon svg")).toBeVisible();

  const themeToggle = page.getByRole("button", {
    name: "Toggle color theme",
  });
  await themeToggle.click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-mantine-color-scheme",
    "dark",
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute(
    "data-mantine-color-scheme",
    "dark",
  );

  await account.click();
  await expect(page.getByRole("menu")).toContainText("alice");
  await expect(page.getByRole("menu")).toContainText("Email not provided");
  await expect(page.getByRole("menuitem", { name: "Profile" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "System Settings" })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".navigation-rail").getByRole("button", { name: "System Settings" }).click();
  await expect(page).toHaveURL(/\/settings\/users$/);
  await page.goto(`${webBasePath}workspace`);

  await account.click();
  await page.getByRole("menuitem", { name: "Profile" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { level: 1, name: "alice" })).toBeVisible();

  await account.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("bottom-right language menu opens upward, persists each locale, and dismisses by keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWorkspace(page, {
    id: "owner",
    username: "hana",
    fullName: "Hana Yamada",
    email: "hana@example.com",
    isAdmin: false,
  });

  const languageButton = page.locator(".shell-language-button");
  const account = page.getByRole("button", { name: "Account", exact: true });
  await expect(account.locator(".shell-gid-identicon svg")).toBeVisible();
  await account.click();
  const accountMenu = page.getByRole("menu");
  await expect(accountMenu).toBeVisible();
  await expect(accountMenu).toContainText("Hana Yamada");
  await expect(accountMenu).toContainText("hana@example.com");
  await page.keyboard.press("Escape");
  await expect(accountMenu).toBeHidden();

  await languageButton.focus();
  await page.keyboard.press("Enter");
  const languageMenu = page.getByRole("menu");
  await expect(languageMenu).toBeVisible();
  const triggerBox = await languageButton.boundingBox();
  const menuBox = await languageMenu.boundingBox();
  expect(triggerBox).not.toBeNull();
  expect(menuBox).not.toBeNull();
  expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(triggerBox!.y + 1);
  await page.keyboard.press("Escape");
  await expect(languageMenu).toBeHidden();

  for (const [label, locale, localizedFooter] of [
    ["日本語", "ja", "翻訳システム Rimuru Company © 2026"],
    ["中文", "zh", "翻译系统 Rimuru Company © 2026"],
    ["English", "en", "Translation System Rimuru Company © 2026"],
  ] as const) {
    await languageButton.click();
    await page.getByRole("menuitem", { name: label }).click();
    await expect(languageMenu).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem("excel-translator-locale")),
      )
      .toBe(locale);
    await expect(page.getByRole("contentinfo")).toContainText(localizedFooter);
  }
  await expect(page.getByRole("contentinfo")).toContainText(
    "Translation System Rimuru Company © 2026",
  );
  await languageButton.click();
  await page.getByRole("menuitem", { name: "中文" }).click();
  await page.reload();
  await expect(page.getByRole("contentinfo")).toContainText(
    "翻译系统 Rimuru Company © 2026",
  );

  const navigationToggle = page.locator(".mantine-Burger-root");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    if (
      width < 768 &&
      (await navigationToggle.getAttribute("aria-expanded")) === "false"
    ) {
      await navigationToggle.click();
    }
    const languageBox = await languageButton.boundingBox();
    expect(languageBox).not.toBeNull();
    expect(languageBox!.x).toBeGreaterThanOrEqual(0);
    expect(languageBox!.x + languageBox!.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
