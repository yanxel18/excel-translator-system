import { expect, test, type Page } from "../../support/test";

const allCapabilities = {
  createJobs: true,
  jobs: true,
  vocabularyRead: true,
  vocabularyCreate: true,
  vocabularyEdit: true,
  systemAdmin: true,
  systemSettings: true,
  profile: true,
  notices: true,
};
const policy = {
  version: 1,
  roles: {
    ADMINISTRATOR: { ...allCapabilities },
    MODERATOR: { ...allCapabilities, systemAdmin: false, systemSettings: false },
    GENERAL: { ...allCapabilities, vocabularyCreate: false, vocabularyEdit: false, systemAdmin: false, systemSettings: false },
  },
  vocabularySharingAcrossBases: true,
};

async function mockSession(page: Page, options: { isAdmin: boolean; capabilities: typeof allCapabilities; locale?: "en" | "ja" | "zh" }) {
  await page.addInitScript((locale) => {
    localStorage.setItem("excel-translator-token", "access-policy-test-session");
    localStorage.setItem("excel-translator-locale", locale);
  }, options.locale ?? "en");
  await page.route(/\/(?:api|excel-convert)\//, async (route) => {
    const request = route.request();
    if (!["fetch", "xhr"].includes(request.resourceType())) return route.continue();
    const path = new URL(request.url()).pathname.replace(/^\/(?:api|excel-convert)/, "");
    if (path === "/admin/access-policy") {
      if (request.method() === "PATCH") {
        const updated = request.postDataJSON();
        await route.fulfill({ json: { ...updated, version: updated.version + 1 } });
      } else await route.fulfill({ json: policy });
      return;
    }
    const profile = {
      id: "admin-id",
      username: options.isAdmin ? "admin" : "member",
      fullName: options.isAdmin ? "Admin" : "Member",
      email: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      isAdmin: options.isAdmin,
      accessLevel: options.isAdmin ? "ADMINISTRATOR" : "GENERAL",
      accessPolicy: {
        role: options.isAdmin ? "ADMINISTRATOR" : "GENERAL",
        capabilities: options.capabilities,
        vocabularySharingAcrossBases: true,
      },
    };
    const body = path === "/profile" ? profile
      : path === "/system/info" ? { year: 2026, maxUploadSizeMb: 50 }
        : path === "/notifications/unread-count" ? { count: 0 }
          : path === "/history" ? { data: [], total: 0, page: 1, pageSize: 10, nextCursor: null }
          : path === "/admin/users" || path === "/admin/bases" ? { data: [], total: 0, page: 1, pageSize: 10 }
            : path === "/admin/maintenance-schedule" ? { enabled: false, startsAt: null, endsAt: null }
              : [];
    await route.fulfill({ json: body });
  });
}

for (const copy of [
    { locale: "ja", title: "アクセスレベル", header: "権限と適用範囲", role: "モデレーター", capability: "翻訳ジョブへのアクセス", share: "拠点間で用語集を共有", save: "アクセス設定を保存", success: "アクセス設定を保存し、監査記録に記録しました。" },
    { locale: "zh", title: "访问级别", header: "权限及适用范围", role: "版主", capability: "访问翻译任务", share: "跨基地共享词汇表", save: "保存访问策略", success: "访问策略已保存并记录到审计日志。" },
  ] as const) {
    test(`access controls and save status are localized in ${copy.locale}`, async ({ page }) => {
      await mockSession(page, { isAdmin: true, capabilities: allCapabilities, locale: copy.locale });
      await page.goto("/excel-convert/settings/users");
      await page.locator(".system-settings-nav").getByRole("button", { name: copy.title }).click();
      const matrix = page.getByRole("region", { name: copy.title });
      await expect(matrix.getByRole("columnheader", { name: copy.header })).toBeVisible();
      const jobs = matrix.getByRole("checkbox", { name: `${copy.role}: ${copy.capability}`, exact: true });
      await jobs.uncheck();
      await expect(page.getByRole("switch", { name: copy.share })).toBeChecked();
      await page.getByRole("button", { name: copy.locale === "ja" ? "表示言語を変更" : "更改显示语言" }).click();
      await page.getByRole("menuitem", { name: "English", exact: true }).click();
      await expect(page.getByRole("checkbox", { name: "Moderator: Access translation jobs", exact: true })).not.toBeChecked();
      await page.getByRole("button", { name: "Change language" }).click();
      await page.getByRole("menuitem", { name: copy.locale === "ja" ? "日本語" : "中文", exact: true }).click();
      await expect(jobs).not.toBeChecked();
      await page.getByRole("button", { name: copy.save, exact: true }).click();
      await expect(page.getByRole("alert").filter({ hasText: copy.success })).toBeVisible();
      await expect(jobs).not.toBeChecked();
      await expect(matrix).not.toContainText("Create translation jobs");
      await expect(matrix).not.toContainText("Administrator-only");
    });
  }

for (const copy of [
  {
    locale: "en",
    usersScope: "Manage user accounts and Bases when enabled for the role.",
    settingsScope: "Configure sign-in, file, maintenance, and email settings. Only administrators can change access policy.",
  },
  {
    locale: "ja",
    usersScope: "ロールに権限が付与されている場合、ユーザーと拠点を管理します。",
    settingsScope: "サインイン、ファイル、メンテナンス、メールを設定します。アクセス設定を変更できるのは管理者のみです。",
  },
  {
    locale: "zh",
    usersScope: "在角色获得权限时管理用户和基地。",
    settingsScope: "配置登录、文件、维护和邮件设置。只有管理员可以更改访问策略。",
  },
] as const) {
  test(`access descriptions explain configurable and administrator-only scope in ${copy.locale}`, async ({ page }) => {
    await mockSession(page, { isAdmin: true, capabilities: allCapabilities, locale: copy.locale });
    await page.goto("/excel-convert/settings/access");
    await expect(page.getByText(copy.usersScope, { exact: true })).toBeVisible();
    await expect(page.getByText(copy.settingsScope, { exact: true })).toBeVisible();
  });
}

for (const copy of [
  { locale: "ja", share: "拠点間で用語集を共有", save: "アクセス設定を保存", conflict: "別のセッションでアクセス設定が変更されました。このパネルを再読み込みしてから保存してください。" },
  { locale: "zh", share: "跨基地共享词汇表", save: "保存访问策略", conflict: "其他会话已更改访问策略。请重新加载此面板后再保存。" },
] as const) {
  test(`a save conflict stays localized and preserves edits in ${copy.locale}`, async ({ page }) => {
    await mockSession(page, { isAdmin: true, capabilities: allCapabilities, locale: copy.locale });
    await page.route(/\/(?:api|excel-convert)\/admin\/access-policy$/, async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      await route.fulfill({ status: 409, json: { message: "Conflict", statusCode: 409 } });
    });
    await page.goto("/excel-convert/settings/access");
    const sharing = page.getByRole("switch");
    await page.getByText(copy.share, { exact: true }).click();
    await page.getByRole("button", { name: copy.save, exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: copy.conflict })).toBeVisible();
    await expect(sharing).not.toBeChecked();
  });
}

test("sharing is disabled during save so the response cannot discard a newer edit", async ({ page }) => {
  await mockSession(page, { isAdmin: true, capabilities: allCapabilities });
  let finishSave: (() => void) | undefined;
  await page.route(/\/(?:api|excel-convert)\/admin\/access-policy$/, async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    const updated = route.request().postDataJSON();
    await new Promise<void>((resolve) => { finishSave = resolve; });
    await route.fulfill({ json: { ...updated, version: updated.version + 1 } });
  });
  await page.goto("/excel-convert/settings/access");
  const sharing = page.getByRole("switch");
  await page.getByText("Share vocabulary across Bases", { exact: true }).click();
  await page.getByRole("button", { name: "Save access policy" }).click();
  try {
    await expect(sharing).toBeDisabled();
  } finally {
    finishSave?.();
  }
  await expect(sharing).toBeEnabled();
  await expect(sharing).not.toBeChecked();
});

test("access matrix persists policy edits and sharing scope", async ({ page }) => {
  await mockSession(page, { isAdmin: true, capabilities: allCapabilities });
  await page.goto("/excel-convert/settings/users");
  await page.locator(".system-settings-nav").getByRole("button", { name: "Access levels" }).click();
  const matrix = page.getByRole("region", { name: "Access levels" });
  await expect(matrix.getByRole("columnheader", { name: "Administrator" })).toBeVisible();
  await expect(matrix.getByRole("columnheader", { name: "Moderator" })).toBeVisible();
  await expect(matrix.getByRole("columnheader", { name: "General user" })).toBeVisible();
  const moderatorJobs = matrix.getByRole("checkbox", { name: "Moderator: Access translation jobs" });
  await moderatorJobs.click();
  await expect(moderatorJobs).not.toBeChecked();
  await page.getByText("Share vocabulary across Bases", { exact: true }).click();
  await page.getByRole("button", { name: "Save access policy" }).click();
  await expect(page.getByText("Access policy saved and audited.")).toBeVisible();
  await expect(moderatorJobs).not.toBeChecked();
});

test("disabled job capabilities hide upload, history, and notification affordances", async ({ page }) => {
  await mockSession(page, {
    isAdmin: false,
    capabilities: { ...allCapabilities, createJobs: false, jobs: false, notices: false, systemAdmin: false, systemSettings: false },
  });
  await page.goto("/excel-convert/");
  await expect(page.getByRole("button", { name: "Browse files" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Translation history" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open notifications" })).toHaveCount(0);
  await page.goto("/excel-convert/history");
  await expect(page.getByText("This capability is disabled by access policy.")).toBeVisible();
});

test("general-user defaults retain workbook, own-history, and vocabulary access", async ({ page }) => {
  const generalDefaults = {
    ...allCapabilities,
    systemAdmin: false,
    systemSettings: false,
    vocabularyCreate: false,
    vocabularyEdit: false,
  };
  await mockSession(page, { isAdmin: false, capabilities: generalDefaults });
  await page.goto("/excel-convert/");
  await expect(page.getByRole("button", { name: "Browse files", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Translation history" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open notifications" })).toBeVisible();
  await page.getByRole("button", { name: "Translation history" }).click();
  await expect(page).toHaveURL(/\/excel-convert\/history$/);
  await expect(page.locator(".history-page")).toBeVisible();
  await expect(page.getByText("No workbooks in history yet.")).toBeVisible();
});
