import { expect, test } from "../../support/test";

const api = process.env.API_BASE_URL || "http://localhost:3000/excel-convert";
const web = process.env.WEB_BASE_PATH || "/excel-convert/";

test("workspace scroll track spans the app while its content stays centered", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("excel-translator-token", "workspace-scroll-test"),
  );
  await page.route(`${api}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      new URL(api).pathname,
      "",
    );
    const body =
      path === "/profile"
        ? { id: "owner", username: "alice", isAdmin: false }
        : path === "/notifications/unread-count"
          ? { count: 0 }
          : [];
    await route.fulfill({ json: body });
  });

  await page.goto(`${web}workspace`);

  const content = page.locator(".main-content");
  const workspace = content.locator("> *").first();
  await expect(
    page.getByRole("heading", { name: "Translate a workbook" }),
  ).toBeVisible();

  for (const { width, height } of [
    { width: 1920, height: 480 },
    { width: 375, height: 640 },
  ]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() =>
      content.evaluate((element) => element.scrollHeight > element.clientHeight),
    ).toBe(true);
    await expect.poll(() =>
      content.evaluate((element) =>
        [...element.querySelectorAll("*")].filter((child) => {
          const style = getComputedStyle(child);
          return (
            ["auto", "scroll"].includes(style.overflowY) &&
            child.scrollHeight > child.clientHeight
          );
        }).length,
      ),
    ).toBe(0);

    const scrollBounds = await content.evaluate((element) => {
      const contentBounds = element.getBoundingClientRect();
      const shellElement = element.parentElement!;
      const shellBounds = shellElement.getBoundingClientRect();
      const workspaceBounds = element.firstElementChild!.getBoundingClientRect();
      const paddingRight = Number.parseFloat(
        getComputedStyle(shellElement).paddingRight,
      );
      return {
        contentRight: contentBounds.right,
        shellRight: shellBounds.right,
        paddingRight,
        contentCenter: (contentBounds.left + contentBounds.right) / 2,
        workspaceCenter: (workspaceBounds.left + workspaceBounds.right) / 2,
      };
    });
    expect(
      Math.abs(
        scrollBounds.contentRight -
          (scrollBounds.shellRight - scrollBounds.paddingRight),
      ),
    ).toBeLessThan(2);
    expect(
      Math.abs(scrollBounds.contentCenter - scrollBounds.workspaceCenter),
    ).toBeLessThan(2);
    await expect.poll(() =>
      workspace.evaluate((element) => element.getBoundingClientRect().width),
    ).toBeLessThanOrEqual(1380);

    await content.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(page.getByRole("contentinfo")).toBeInViewport();
  }
});

test("workspace workbook preview can fill and restore the viewport", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("excel-translator-token", "workspace-preview-test"),
  );
  await page.route(`${api}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      new URL(api).pathname,
      "",
    );
    const body =
      path === "/profile"
        ? { id: "owner", username: "alice", isAdmin: false }
        : path === "/jobs"
          ? [{
              id: "job-preview",
              fileName: "workspace-report.xlsx",
              fileSize: 1024,
              status: "COMPLETED",
              progress: 100,
              createdAt: "2026-12-05T00:00:00.000Z",
              completedAt: "2026-12-05T00:01:00.000Z",
              sourceLanguage: "JAPANESE",
              targetLanguage: "ENGLISH",
              selectedSheets: [],
              availableSheets: [],
              vocabularyGroupId: null,
            }]
          : path === "/notifications/unread-count"
            ? { count: 0 }
            : [];
    await route.fulfill({ json: body });
  });

  await page.goto(`${web}workspace`);
  await page.getByRole("button", { name: "View workspace-report.xlsx" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Maximize preview" }).click();
  await expect(dialog.getByRole("button", { name: "Restore preview size" })).toBeVisible();
  await expect(dialog.locator("iframe")).toHaveAttribute("style", /calc\(100dvh - 112px\)/);
  await dialog.getByRole("button", { name: "Restore preview size" }).click();
  await expect(dialog.getByRole("button", { name: "Maximize preview" })).toBeVisible();
});
