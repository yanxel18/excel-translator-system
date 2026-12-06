import { expect, test, type Page } from "../../support/test";
import type { UserDetail } from "../../../../project/apps/web/src/features/system-settings/api";

const userId = "11111111-1111-4111-8111-111111111111";
const baseId = "22222222-2222-4222-8222-222222222222";
const base = { id: baseId, code: "TKY", name: "Tokyo" };
const user = {
  id: userId,
  gid: "staff-001",
  username: "alice",
  email: "alice@example.com",
  baseId,
  base,
  enabled: true,
  accessLevel: "GENERAL" as const,
};

const capabilityDefaults = {
  createJobs: true, jobs: true, vocabularyRead: true, profile: true, notices: true,
};
const accessPolicy = {
  version: 1,
  vocabularySharingAcrossBases: false,
  roles: {
    ADMINISTRATOR: { ...capabilityDefaults, vocabularyCreate: true, vocabularyEdit: true, systemAdmin: true, systemSettings: true },
    MODERATOR: { ...capabilityDefaults, vocabularyCreate: true, vocabularyEdit: true, systemAdmin: false, systemSettings: false },
    GENERAL: { ...capabilityDefaults, vocabularyCreate: false, vocabularyEdit: false, systemAdmin: false, systemSettings: false },
  },
};

async function setup(page: Page, rejectUpdate = false) {
  let enabled = true;
  let emailSettings: Record<string, any> = {
    enabled: false, host: "", port: 587, secure: false, username: "",
    fromAddress: "", fromName: "", hasPassword: false,
    templates: {
      en: { subject: "Reset", body: "{{resetUrl}}" },
      ja: { subject: "再設定", body: "{{resetUrl}}" },
      zh: { subject: "重置", body: "{{resetUrl}}" },
    },
  };
  const emailUpdates: Record<string, unknown>[] = [];
  const testRecipients: string[] = [];
  let applicationSettings = {
    maxUploadSizeMb: 50,
    maxConcurrentTranslations: 5,
  };
  await page.addInitScript(() => {
    localStorage.setItem("excel-translator-token", "settings-test-session");
    localStorage.setItem("excel-translator-locale", "en");
  });
  await page.route(/\/(?:api|excel-convert)\//, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/(?:api|excel-convert)/, "");
    if (!["fetch", "xhr"].includes(request.resourceType())) return route.continue();
    if (path === "/admin/application-settings") {
      if (request.method() === "PATCH")
        applicationSettings = request.postDataJSON();
      await route.fulfill({ json: applicationSettings });
      return;
    }
    if (path === "/auth/email/settings" && request.method() === "PATCH") {
      const update = request.postDataJSON();
      emailUpdates.push(update);
      const { password, clearPassword, ...saved } = update;
      emailSettings = {
        ...emailSettings,
        ...saved,
        hasPassword: clearPassword ? false : Boolean(password) || emailSettings.hasPassword,
      };
      await route.fulfill({ json: emailSettings });
      return;
    }
    if (path === "/auth/email/settings/test" && request.method() === "POST") {
      testRecipients.push(request.postDataJSON().recipient);
      await route.fulfill({ json: { sent: true } });
      return;
    }
    if (path === `/v2/admin/users/${userId}` && request.method() === "PATCH") {
      expect(request.postDataJSON()).toEqual({ enabled: !enabled });
      if (rejectUpdate) {
        await route.fulfill({
          status: 400,
          json: { message: "Cannot disable the last administrator." },
        });
      } else {
        enabled = request.postDataJSON().enabled;
        await route.fulfill({ json: { ...user, enabled } });
      }
      return;
    }
    const body =
      path === "/profile"
        ? { id: "admin", username: "admin", isAdmin: true }
        : path === "/admin/users"
          ? { data: [{ ...user, enabled }], total: 1, page: 1, pageSize: 10 }
          : path === `/admin/users/${userId}`
            ? { ...user, enabled, hasLocalPassword: true, identityProviders: ["LOCAL"], sessionVersion: 0 }
            : path === "/admin/bases"
              ? { data: [base], total: 1, page: 1, pageSize: 10 }
              : path === "/system/info"
                ? { year: 2026, maxUploadSizeMb: applicationSettings.maxUploadSizeMb }
              : path === "/auth/oidc/settings"
                ? { mode: "LOCAL", enabled: false, keycloakUrl: "", realm: "", clientId: "", issuerUrl: "", requiredGroup: "" }
                : path === "/auth/email/settings"
                    ? emailSettings
                : path === "/admin/maintenance-schedule"
                  ? { enabled: false, startsAt: null, endsAt: null }
                : path === "/admin/access-policy"
                  ? accessPolicy
                : path === "/notifications/unread-count"
                  ? { count: 0 }
                  : [];
    await route.fulfill({ json: body });
  });
  return { emailUpdates, testRecipients };
}

test("settings navigation aligns icon and label to the left", async ({ page }) => {
  await setup(page);
  await page.goto("/excel-convert/settings/users");
  const nav = page.locator(".system-settings-nav");
  await expect(nav.getByRole("button")).toHaveCount(8);
  await expect(nav.getByRole("button", { name: "Email settings" })).toBeVisible();
  for (const button of await nav.getByRole("button").all()) {
    const bounds = await button.boundingBox();
    const icon = await button.locator("svg").first().boundingBox();
    const label = await button.locator(".mantine-Button-label").boundingBox();
    expect(bounds && icon && label).toBeTruthy();
    expect(icon!.x - bounds!.x).toBeLessThanOrEqual(20);
    expect(label!.x - icon!.x).toBeLessThanOrEqual(40);
    const textStart = await button.locator(".mantine-Button-label").evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().x - element.getBoundingClientRect().x;
    });
    expect(textStart).toBeLessThanOrEqual(1);
  }
});

// The access policy is now configurable (loaded from /admin/access-policy) instead of a fixed, read-only matrix.
test("access levels panel shows the configurable role capability matrix", async ({ page }) => {
  await setup(page);
  await page.goto("/excel-convert/settings/users");
  await page.locator(".system-settings-nav").getByRole("button", { name: "Access levels" }).click();
  await expect(page.getByRole("heading", { name: "Access levels", level: 2 })).toBeVisible();
  const matrix = page.getByRole("region", { name: "Access levels" });
  await expect(matrix.getByRole("columnheader", { name: "Administrator" })).toBeVisible();
  await expect(matrix.getByRole("columnheader", { name: "Moderator" })).toBeVisible();
  await expect(matrix.getByRole("columnheader", { name: "General user" })).toBeVisible();
  const vocabularyRow = matrix.getByRole("row", { name: /View vocabulary/ });
  await expect(vocabularyRow).toContainText("Read groups allowed by the sharing setting and Base scope.");
  for (const level of ["Administrator", "Moderator", "General user"]) {
    await expect(vocabularyRow.getByRole("checkbox", { name: `${level}: View vocabulary` })).toBeChecked();
  }
  const manageUsers = matrix.getByRole("row", { name: /Manage users and Bases/ });
  await expect(manageUsers.getByRole("checkbox", { name: "Administrator: Manage users and Bases" })).toBeChecked();
  await expect(manageUsers.getByRole("checkbox", { name: "Administrator: Manage users and Bases" })).toBeDisabled();
  await expect(manageUsers.getByRole("checkbox", { name: "General user: Manage users and Bases" })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: /Share vocabulary across Bases/ })).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Save access policy" })).toBeEnabled();
});

test("email settings are available in system settings without exposing credentials", async ({ page }) => {
  await setup(page);
  await page.goto("/excel-convert/settings/users");
  await page.locator(".system-settings-nav").getByRole("button", { name: "Email settings" }).click();
  await expect(page.getByRole("heading", { name: "Email settings", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Password recovery delivery" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Test email delivery" })).toBeVisible();
  await expect(page.getByLabel("SMTP host")).toBeVisible();
  await expect(page.getByLabel("SMTP password")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Save email settings" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Send test email" })).toBeDisabled();
  await page.getByRole("tab", { name: "Password reset message" }).click();
  await expect(page.getByRole("heading", { name: "Password reset message" })).toBeVisible();
  await expect(page.getByLabel("Email subject").first()).toHaveValue("Reset");
  await expect(page.getByRole("tab", { name: "Japanese" })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 760 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  const panel = await page.locator(".email-settings").boundingBox();
  expect(panel).not.toBeNull();
  expect(panel!.x).toBeGreaterThanOrEqual(0);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(320);
  await expect(page.getByRole("button", { name: "Save password reset message" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.getByRole("button", { name: "Change language" }).click();
  await page.getByRole("menuitem", { name: "日本語", exact: true }).click();
  await page.getByRole("tab", { name: "メール設定" }).click();
  await expect(page.getByLabel("SMTP ホスト")).toBeVisible();
  await page.getByRole("tab", { name: "パスワード再設定メールの内容" }).click();
  await expect(page.getByLabel("メールの件名").first()).toBeVisible();
  await expect(page.getByRole("tab", { name: "英語" })).toBeVisible();
});

test("email settings validate SMTP credentials and only test saved enabled settings", async ({ page }) => {
  const { emailUpdates, testRecipients } = await setup(page);
  await page.goto("/excel-convert/settings/email");
  const save = page.getByRole("button", { name: "Save email settings" });
  const send = page.getByRole("button", { name: "Send test email" });
  await expect(save).toBeDisabled();
  await expect(send).toBeDisabled();

  await page.getByLabel("SMTP host").fill("smtp.example.com");
  await page.getByLabel("Sender email").fill("translator@example.com");
  await page.getByLabel("SMTP username").fill("translator@example.com");
  await page.getByText("Enable password reset email", { exact: true }).click();
  await expect(page.getByRole("switch", { name: /Enable password reset email/ })).toBeChecked();
  await page.getByLabel("Test recipient").fill("recipient@example.com");
  await expect(page.getByText("Enter an SMTP password before enabling email.")).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(send).toBeDisabled();

  await page.getByRole("tab", { name: "Password reset message" }).click();
  const message = page.getByLabel("Email message").first();
  await message.fill("Reset your password");
  await expect(page.getByText("The message must include the {{resetUrl}} placeholder.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save password reset message" })).toBeDisabled();
  await message.fill("Reset your password: {{resetUrl}}");
  await page.getByRole("tab", { name: "Email settings" }).click();
  await page.getByLabel("SMTP password").fill("temporary-secret");
  await expect(save).toBeEnabled();
  await expect(send).toBeDisabled();
  await save.click();
  await expect(page.getByRole("alert")).toContainText("Email settings saved.");
  expect(emailUpdates).toHaveLength(1);
  await page.getByRole("tab", { name: "Email settings" }).click();
  await expect(save).toBeDisabled();
  await expect(send).toBeEnabled();
  await send.click();
  await expect(page.getByRole("alert")).toContainText("Test email sent.");
  expect(testRecipients).toEqual(["recipient@example.com"]);

  await page.getByRole("tab", { name: "Password reset message" }).click();
  await page.getByRole("tabpanel", { name: "English" }).getByLabel("Email subject").fill("Reset your password");
  await page.getByRole("tab", { name: "Japanese" }).click();
  await page.getByRole("tabpanel", { name: "Japanese" }).getByLabel("Email subject").fill("パスワードを再設定");
  await page.getByRole("button", { name: "Change language" }).click();
  await page.getByRole("menuitem", { name: "日本語", exact: true }).click();
  await expect(page.getByRole("tab", { name: "パスワード再設定メールの内容" })).toBeVisible();
  await page.getByRole("tab", { name: "日本語" }).click();
  await expect(page.getByRole("tabpanel", { name: "日本語" }).getByLabel("メールの件名")).toHaveValue("パスワードを再設定");
  await page.getByRole("tab", { name: "英語" }).click();
  await expect(page.getByRole("tabpanel", { name: "英語" }).getByLabel("メールの件名")).toHaveValue("Reset your password");
  await page.getByRole("button", { name: "パスワード再設定メールを保存" }).click();
  await expect(page.getByRole("alert")).toContainText("メール設定を保存しました。");
  expect(emailUpdates).toHaveLength(2);
  expect(emailUpdates[1].templates).toMatchObject({
    en: { subject: "Reset your password" },
    ja: { subject: "パスワードを再設定" },
  });
});

test("System Settings content icons share a color and have no border", async ({ page }) => {
  await setup(page);
  await page.goto("/excel-convert/settings/users");
  const nav = page.locator(".system-settings-nav");
  const fileMenuIcon = nav.getByRole("button", { name: "Files & processing" }).locator("svg").first();
  const usersMenuIcon = nav.getByRole("button", { name: "Bases" }).locator("svg").first();
  const filesColor = await fileMenuIcon.evaluate((element) => getComputedStyle(element).color);
  const usersColor = await usersMenuIcon.evaluate((element) => getComputedStyle(element).color);
  expect(filesColor).toBe(usersColor);
  await nav.getByRole("button", { name: "Files & processing" }).click();
  const filesHeadingIcon = page.getByRole("heading", { name: "Files & processing" }).locator("svg");
  const filesHeadingColor = await filesHeadingIcon.evaluate((element) => getComputedStyle(element).color);
  await nav.getByRole("button", { name: "Maintenance notices" }).click();
  const maintenanceHeadingIcon = page.getByRole("heading", { name: "Maintenance notices" }).locator("svg");
  await expect(maintenanceHeadingIcon).toBeVisible();
  const maintenanceHeadingColor = await maintenanceHeadingIcon.evaluate((element) => getComputedStyle(element).color);
  expect(filesHeadingColor).toBe(maintenanceHeadingColor);
  let contentIconColor: string | undefined;
  for (const [label, selector] of [
    ["Access levels", ".access-levels-title-icon svg"],
    ["Vocabulary", ".vocabulary-title-icon svg"],
    ["Email settings", ".email-settings-title-icon svg"],
  ] as const) {
    await nav.getByRole("button", { name: label }).click();
    const icon = page.locator(selector);
    await expect(icon).toBeVisible();
    const color = await icon.evaluate((element) => getComputedStyle(element).color);
    contentIconColor ??= color;
    expect(color).toBe(contentIconColor);
    const border = await icon.evaluate((element) => getComputedStyle(element.parentElement!).borderWidth);
    expect(border).toBe("0px");
  }
});

test("user search ignores removed filters and can be cleared with the keyboard", async ({ page }) => {
  await setup(page);
  const requests: URL[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/^\/(?:api|excel-convert)\/admin\/users$/.test(url.pathname)) requests.push(url);
  });
  await page.goto(`/excel-convert/settings/users?baseId=${baseId}&enabled=false&page=2`);
  const filters = page.locator(".settings-filters");
  await expect(filters.getByLabel("Base", { exact: true })).toHaveCount(0);
  await expect(filters.getByLabel("Enabled", { exact: true })).toHaveCount(0);
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  expect(requests[0].searchParams.has("baseId")).toBe(false);
  expect(requests[0].searchParams.has("enabled")).toBe(false);
  const search = filters.getByRole("textbox");
  await search.fill("alice");
  await filters.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/q=alice/);
  const clear = filters.getByRole("button", { name: "Clear search" });
  await clear.focus();
  await page.keyboard.press("Enter");
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  await expect(clear).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has("q")).toBe(false);
  await expect.poll(() => requests.at(-1)?.searchParams.has("q")).toBe(false);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  expect(new URL(page.url()).searchParams.has("baseId")).toBe(false);
  expect(new URL(page.url()).searchParams.has("enabled")).toBe(false);
});

test("admins can update upload size and translation concurrency", async ({ page }) => {
  await setup(page);
  await page.goto("/excel-convert/settings/files");

  const uploadLimit = page.getByRole("textbox", {
    name: "Maximum workbook size (MB)",
  });
  const concurrency = page.getByRole("textbox", {
    name: "Concurrent translations",
  });
  await expect(uploadLimit).toHaveValue("50");
  await expect(concurrency).toHaveValue("5");
  await uploadLimit.fill("200");
  await concurrency.fill("2");
  await page.getByRole("button", { name: "Save file settings" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "File settings saved." }),
  ).toBeVisible();
  await expect(uploadLimit).toHaveValue("200");
  await expect(concurrency).toHaveValue("2");
});

test("user access switch persists and survives reload", async ({ page }) => {
  await setup(page);
  await page.goto("/excel-convert/settings/users");
  await expect(page.getByRole("cell", { name: "TKY", exact: true })).toBeVisible();
  await expect(page.getByText("Tokyo", { exact: true })).toHaveCount(0);
  const toggle = page.getByRole("switch", { name: "Enabled: alice" });
  await expect(toggle).toBeChecked();
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect(page.getByRole("alert").filter({ hasText: "User access updated." })).toBeVisible();
  await page.reload();
  await expect(toggle).not.toBeChecked();
});

test("rejected access change preserves state and displays the server error", async ({ page }) => {
  await setup(page, true);
  await page.goto("/excel-convert/settings/users");
  const toggle = page.getByRole("switch", { name: "Enabled: alice" });
  await expect(toggle).toBeChecked();
  await page.locator(".mantine-Switch-body").filter({ has: toggle }).click();
  await expect(page.getByRole("alert")).toContainText("Cannot disable the last administrator.");
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeEnabled();
});

test("account edits use acronyms, preserve password controls and survive reload", async ({ page }, testInfo) => {
  await setup(page);
  let detail: UserDetail = {
    ...user,
    fullName: "Alice Example",
    baseId: "33333333-3333-4333-8333-333333333333",
    base: { id: "33333333-3333-4333-8333-333333333333", code: "MSTY", name: "Legacy factory" },
    hasLocalPassword: true,
    identityProviders: ["LOCAL"],
    sessionVersion: 0,
  };
  const writes: Record<string, unknown>[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`**/admin/users/${userId}`, (route) => {
    expect(route.request().method()).toBe("GET");
    return route.fulfill({ json: detail });
  });
  await page.route(`**/v2/admin/users/${userId}`, async (route) => {
    const body = route.request().postDataJSON();
    writes.push(body);
    expect(body).not.toHaveProperty("gid");
    expect(body).not.toHaveProperty("baseId");
    expect(body).not.toHaveProperty("password");
    detail = {
      ...detail,
      username: body.username,
      fullName: body.fullName,
      email: body.email,
      enabled: body.enabled,
      accessLevel: body.accessLevel,
      baseId: body.baseAcronym === null ? null : body.baseAcronym === "TKY" ? base.id : detail.baseId,
      base: body.baseAcronym === null ? null : body.baseAcronym === "TKY" ? base : detail.base,
    };
    await route.fulfill({
      json: {
        id: userId,
        username: detail.username,
        fullName: detail.fullName,
        email: detail.email,
        baseAcronym: body.baseAcronym,
        enabled: detail.enabled,
        accessLevel: detail.accessLevel,
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.goto(`/excel-convert/settings/users/${userId}`);
  await expect(page.getByRole("textbox", { name: "Base", exact: true })).toHaveValue("MSTY");
  const fullName = page.getByRole("textbox", { name: "Full name", exact: true });
  await fullName.fill("𠮷".repeat(51));
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(fullName).toHaveAttribute("aria-invalid", "true");
  expect(writes).toEqual([]);
  await fullName.fill("𠮷".repeat(50));
  await page.getByRole("textbox", { name: "Username", exact: true }).fill("jt0191340");
  await page.getByRole("textbox", { name: "Access level", exact: true }).click();
  await page.getByRole("option", { name: "Moderator", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "User saved." })).toBeVisible();
  expect(writes).toEqual([{
    username: "jt0191340",
    fullName: "𠮷".repeat(50),
    email: user.email,
    baseAcronym: "MSTY",
    enabled: true,
    accessLevel: "MODERATOR",
  }]);
  await expect(page.getByRole("button", { name: "Reset local password", exact: true })).toBeVisible();
  await page.reload();
  await expect(fullName).toHaveValue("𠮷".repeat(50));
  await expect(page.getByRole("textbox", { name: "Username", exact: true })).toHaveValue("jt0191340");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await testInfo.attach("acronym-user-detail-mobile", {
    body: await page.screenshot({ path: testInfo.outputPath("acronym-user-detail-mobile.png") }),
    contentType: "image/png",
  });
  const baseSelect = page.getByRole("textbox", { name: "Base", exact: true });
  await baseSelect.click();
  await page.getByRole("option", { name: "TKY", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "User saved." })).toBeVisible();
  expect(writes[1].baseAcronym).toBe("TKY");
  await page.reload();
  await expect(baseSelect).toHaveValue("TKY");
  await baseSelect.click();
  await page.getByRole("option", { name: "TKY", exact: true }).click();
  await expect(baseSelect).toHaveValue("");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect.poll(() => writes.length).toBe(3);
  expect(writes[2].baseAcronym).toBeNull();
  await page.reload();
  await expect(baseSelect).toHaveValue("");
  await expect(page.getByRole("button", { name: "Reset local password", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("user editor lists destination Bases after the first 50", async ({ page }) => {
  await setup(page);
  const firstPage = Array.from({ length: 50 }, (_, index) => ({
    id: `base-${index}`,
    code: `BASE${String(index).padStart(2, "0")}`,
    name: `Base ${index}`,
  }));
  const destination = { id: "base-51", code: "BASE51", name: "Base 51" };
  await page.route(/\/admin\/bases\?/, async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("page") === "2") {
      await route.fulfill({ json: { data: [destination], total: 51, page: 2, pageSize: 50 } });
      return;
    }
    await route.fulfill({ json: { data: firstPage, total: 51, page: 1, pageSize: 50 } });
  });

  await page.goto(`/excel-convert/settings/users/${userId}`);
  const baseSelect = page.getByRole("textbox", { name: "Base", exact: true });
  await baseSelect.click();
  await baseSelect.fill("BASE51");
  await expect(page.getByRole("option", { name: "BASE51", exact: true })).toBeVisible();
});

test("editing a legacy OIDC account preserves its login and provider-managed password", async ({ page }) => {
  await setup(page);
  const detail = {
    ...user,
    username: "provider-login",
    fullName: null,
    email: null,
    baseId: null,
    base: null,
    hasLocalPassword: false,
    identityProviders: ["KEYCLOAK"],
    sessionVersion: 0,
  };
  let saved: Record<string, unknown> | undefined;
  await page.route(`**/admin/users/${userId}`, (route) => route.fulfill({ json: detail }));
  await page.route(`**/v2/admin/users/${userId}`, async (route) => {
    saved = route.request().postDataJSON();
    await route.fulfill({ json: { ...saved, id: userId } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`/excel-convert/settings/users/${userId}`);
  const heading = page.getByRole("heading", { name: "Edit user", exact: true });
  await expect(heading).toBeVisible();
  await expect(heading).not.toContainText("provider-login");
  await expect(page.getByRole("textbox", { name: "Username", exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Reset local password", exact: true })).toHaveCount(0);
  await expect(page.getByText("This account password is managed by its identity provider.")).toBeVisible();
  const name = page.getByRole("textbox", { name: "Full name", exact: true });
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  expect(saved).toBeUndefined();
  await name.fill("山田 太郎");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "User saved." })).toBeVisible();
  expect(saved).toEqual({
    username: "provider-login",
    fullName: "山田 太郎",
    email: null,
    baseAcronym: null,
    enabled: true,
    accessLevel: "GENERAL",
  });
  await expect(page.getByText("This account password is managed by its identity provider.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Username", exact: true })).toHaveValue("provider-login");
});

test("settings stay within mobile viewport and actions remain available", async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/excel-convert/settings/users");
  await expect(page.getByRole("button", { name: "Create user", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.locator(".system-settings-nav").getByRole("button", { name: "Bases", exact: true }).click();
  await expect(page.getByRole("cell", { name: "TKY", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Create base", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator(".system-settings-nav").getByRole("button", { name: "Authentication", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Authentication mode", exact: true })).toBeVisible();
});

test("base conflicts and assigned-base deletion errors remain visible", async ({ page }) => {
  await setup(page);
  await page.route("**/admin/bases**", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({ status: 409, json: { message: "Base acronym already exists." } });
    } else {
      await route.fallback();
    }
  });
  await page.route(`**/admin/bases/${baseId}`, async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({ status: 409, json: { message: "Base is assigned to users." } });
    } else {
      await route.fallback();
    }
  });
  await page.goto("/excel-convert/settings/bases");
  await page.getByRole("button", { name: "Create base", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Base name (acronym)").fill("TKY");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Base acronym already exists.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Base is assigned to users.");
});

test("settings navigation and forms remain usable across themes and screen sizes", async ({ page }, testInfo) => {
  await setup(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const theme of ["light", "dark"] as const) {
    await page.addInitScript((value) => {
      localStorage.setItem("mantine-color-scheme-value", value);
    }, theme);
    for (const width of [320, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/excel-convert/settings/users");
      await expect(page.getByRole("cell", { name: "alice", exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const nav = page.locator(".system-settings-nav");
      await expect(nav.getByRole("button", { name: "Users", exact: true })).toHaveAttribute("aria-current", "page");
      if (width === 1440 || width === 320) {
        await testInfo.attach(`users-${theme}-${width}`, {
          body: await page.screenshot({ path: testInfo.outputPath(`users-${theme}-${width}.png`) }),
          contentType: "image/png",
        });
      }
      await nav.getByRole("button", { name: "Authentication", exact: true }).click();
      await expect(page.getByRole("textbox", { name: "Authentication mode", exact: true })).toBeEnabled();
      const server = page.getByRole("textbox", { name: "Keycloak server URL", exact: true });
      const realm = page.getByRole("textbox", { name: "Realm", exact: true });
      await expect(server).toBeVisible();
      if (width === 320) {
        const serverBounds = await server.boundingBox();
        const realmBounds = await realm.boundingBox();
        expect(realmBounds!.y).toBeGreaterThan(serverBounds!.y + serverBounds!.height);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  expect(errors).toEqual([]);
});
