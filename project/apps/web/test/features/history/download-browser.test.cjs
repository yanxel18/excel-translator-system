const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

test("Workspace and History download short translated names in English and Japanese", async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const job = {
    id: "11111111-1111-4111-8111-111111111111", fileName: "H12312.xlsx",
    status: "COMPLETED", progress: 100, fileSize: 8,
    createdAt: "2026-12-05T10:28:00Z", updatedAt: "2026-12-05T10:28:00Z",
    selectedSheets: ["Sheet1"], availableSheets: ["Sheet1"],
    sourceLanguage: "JAPANESE", targetLanguage: "ENGLISH", vocabularyGroupId: null,
  };
  const profile = {
    id: job.id, username: "download-test", fullName: "Download test", email: null, isAdmin: false,
    accessPolicy: {
      role: "GENERAL", vocabularySharingAcrossBases: false,
      capabilities: {
        jobs: true, createJobs: true, vocabularyRead: true, vocabularyCreate: false,
        vocabularyEdit: false, systemAdmin: false, systemSettings: false, profile: true, notices: true,
      },
    },
  };
  await context.route(url => url.pathname.startsWith("/api/"), async route => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
    if (path.endsWith("/download")) {
      const original = new URL(route.request().url()).searchParams.get("version") === "original";
      return route.fulfill({
        body: "workbook",
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename*=UTF-8''H12312_20261205T102800Z_job_${original ? "original" : "translated"}.xlsx`,
        },
      });
    }
    const responses = {
      "/auth/oidc/config": { mode: "LOCAL", enabled: false, url: "", realm: "", clientId: "", setupRequired: false },
      "/auth/login": { access_token: "mock-download-token" },
      "/auth/verify": { valid: true },
      "/profile": profile,
      "/system/info": { maxUploadSizeMb: 50 },
      "/jobs": [job],
      "/history": { data: [job], total: 1, page: 1, pageSize: 20, nextCursor: null },
      "/notifications/unread-count": { count: 0 },
      "/notifications": { data: [], total: 0, nextCursor: null },
      "/maintenance-notice": { active: false },
      "/vocabulary/groups": [],
    };
    assert.ok(Object.hasOwn(responses, path), `Unexpected request: ${path}`);
    return route.fulfill({ json: responses[path] });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const download = async button => {
    await button.waitFor();
    const [file] = await Promise.all([page.waitForEvent("download"), button.click()]);
    assert.equal(await file.failure(), null);
    return file.suggestedFilename();
  };
  try {
    await page.goto("http://localhost:5173/excel-convert/workspace");
    await page.getByRole("textbox", { name: "Username", exact: false }).fill("download-test");
    await page.locator('input[type="password"]').fill("mock-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Change language" }).waitFor();
    for (const locale of ["en", "ja"]) {
      if (locale === "ja") {
        await page.getByRole("button", { name: "Change language" }).click();
        await page.getByRole("menuitem", { name: "日本語" }).click();
      }
      const expected = `H12312-${locale === "ja" ? "翻訳済み" : "translated"}.xlsx`;
      await page.goto("http://localhost:5173/excel-convert/workspace");
      assert.equal(await download(page.getByRole("button", { name: `${locale === "ja" ? "ダウンロード" : "Download"} H12312.xlsx`, exact: true })), expected);
      await page.goto("http://localhost:5173/excel-convert/history");
      assert.equal(await download(page.getByRole("button", { name: `${locale === "ja" ? "ダウンロード" : "Download"} H12312.xlsx`, exact: true })), expected);
      assert.equal(await download(page.getByRole("button", { name: "Download original H12312.xlsx", exact: true })), "H12312_20261205T102800Z_job_original.xlsx");
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    throw new Error(`${error.message}\nPage: ${await page.locator("body").innerText()}\nErrors: ${errors.join("; ")}`, { cause: error });
  } finally {
    await context.close();
    await browser.close();
  }
});
