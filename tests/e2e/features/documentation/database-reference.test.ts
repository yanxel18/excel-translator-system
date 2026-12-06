import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import path from "node:path";

const buildRoot = path.resolve("project", "docs-site", "build");
const basePath = "/excel-convert-docs/";

for (const locale of ["en", "ja"] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${locale} database ERD renders in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") pageErrors.push(message.text());
      });

      await page.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== "http://docs.local" || !url.pathname.startsWith(basePath)) {
          await route.abort("blockedbyclient");
          return;
        }
        let file = path.resolve(buildRoot, decodeURIComponent(url.pathname.slice(basePath.length)));
        if (file !== buildRoot && !file.startsWith(`${buildRoot}${path.sep}`)) {
          await route.abort("blockedbyclient");
          return;
        }
        if (!path.extname(file)) file = path.join(file, "index.html");
        if (!existsSync(file)) {
          await route.fulfill({ status: 404, body: "Built documentation asset not found" });
          return;
        }
        await route.fulfill({ path: file });
      });

      const localePath = locale === "ja" ? "ja/" : "";
      const response = await page.goto(
        `http://docs.local${basePath}${localePath}docs/reference/database-design`,
        { waitUntil: "networkidle" },
      );
      expect(response?.status()).toBe(200);
      const region = page.getByRole("region", {
        name: locale === "ja" ? "横スクロール可能な ER 図" : "Scrollable entity relationship diagram",
      });
      const diagram = region.locator(".docusaurus-mermaid-container");
      await expect(diagram.locator("svg")).toBeVisible({ timeout: 10_000 });
      await expect(diagram).toContainText("TranslationJob");
      await expect(diagram).toContainText("User");

      const originalSvg = await diagram.locator("svg").innerHTML();
      const oppositeScheme = colorScheme === "dark" ? "light" : "dark";
      await page.emulateMedia({ colorScheme: oppositeScheme });
      await expect(page.locator("html")).toHaveAttribute("data-theme", oppositeScheme);
      await expect.poll(async () => {
        const svg = diagram.locator("svg");
        return (await svg.count()) ? svg.innerHTML() : "";
      }).not.toBe(originalSvg);
      await expect(diagram.locator("svg")).toBeVisible();

      await page.setViewportSize({ width: 375, height: 812 });
      const dimensions = await region.evaluate((element) => ({
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
      }));
      expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.clientWidth);
      expect(dimensions.pageWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
      await region.focus();
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
      expect(pageErrors).toEqual([]);
    });
  }
}
