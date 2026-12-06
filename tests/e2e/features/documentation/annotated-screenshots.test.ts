import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import path from "node:path";

const buildRoot = path.resolve("project", "docs-site", "build");
const basePath = "/excel-convert-docs/";
const guides = [
  "getting-started",
  "user-guide/translate-workbook",
  "user-guide/translation-history",
  "user-guide/vocabulary",
  "user-guide/system-settings",
  "user-guide/profile",
  "user-guide/notifications",
];

for (const [locale, viewport] of [
  ["en", { width: 1280, height: 800 }],
  ["ja", { width: 1280, height: 800 }],
  ["en", { width: 375, height: 812 }],
  ["ja", { width: 375, height: 812 }],
] as const) {
  test(`${locale} guides display screenshots underneath their annotations at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    const missingAssets: string[] = [];
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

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
        missingAssets.push(url.pathname);
        await route.fulfill({ status: 404, body: "Built documentation asset not found" });
        return;
      }
      await route.fulfill({ path: file });
    });

    for (const guide of guides) {
      const localePath = locale === "ja" ? "ja/" : "";
      const response = await page.goto(`http://docs.local${basePath}${localePath}docs/${guide}`, {
        waitUntil: "networkidle",
      });
      expect(response?.status(), guide).toBe(200);
      const figures = page.locator("article figure");
      expect(await figures.count(), guide).toBeGreaterThan(0);

      for (let index = 0; index < await figures.count(); index++) {
        const link = figures.nth(index).locator("a").first();
        const image = link.locator("img").first();
        const overlay = link.locator("img").nth(1);
        await expect(image, guide).toHaveAttribute("src", /\.png$/);
        await expect(image, guide).toHaveAttribute("alt", /\S/);
        await expect(overlay, guide).toHaveAttribute("src", /-annotated\.svg$/);
        await expect(overlay, guide).toHaveAttribute("alt", "");
        await expect(overlay, guide).toHaveAttribute("aria-hidden", "true");
        const screenshotSrc = await image.getAttribute("src");
        if (!screenshotSrc) throw new Error(`Screenshot has no source: ${guide}`);
        await expect(link, guide).toHaveAttribute("href", screenshotSrc);
        await expect(overlay, guide).toHaveAttribute("src", screenshotSrc.replace(/\.png$/, "-annotated.svg"));
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((element: HTMLImageElement) => element.decode());
        await overlay.evaluate((element: HTMLImageElement) => element.decode());

        const imageBox = await image.boundingBox();
        const overlayBox = await overlay.boundingBox();
        expect(imageBox, guide).not.toBeNull();
        expect(overlayBox, guide).not.toBeNull();
        if (!imageBox || !overlayBox) throw new Error(`Screenshot is not visible: ${guide}`);
        expect(imageBox.x, guide).toBeGreaterThanOrEqual(0);
        expect(imageBox.x + imageBox.width, guide).toBeLessThanOrEqual(viewport.width + 1);
        for (const dimension of ["x", "y", "width", "height"] as const) {
          expect(Math.abs(imageBox[dimension] - overlayBox[dimension]), `${guide}: ${dimension}`).toBeLessThan(1);
        }

        const rendered = await link.screenshot({ animations: "disabled" });
        const difference = await image.evaluate(async (element: HTMLImageElement, encoded) => {
          const capture = new Image();
          capture.src = `data:image/png;base64,${encoded}`;
          await capture.decode();
          const canvas = document.createElement("canvas");
          canvas.width = capture.width;
          canvas.height = capture.height;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Cannot inspect the rendered screenshot");
          context.drawImage(element, 0, 0, canvas.width, canvas.height);
          const expected = context.getImageData(0, 0, canvas.width, canvas.height).data;
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(capture, 0, 0);
          const actual = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let total = 0;
          let samples = 0;
          for (let y = 8; y < canvas.height; y += 16) {
            for (let x = 8; x < canvas.width; x += 16) {
              const offset = (y * canvas.width + x) * 4;
              for (let channel = 0; channel < 3; channel++) {
                total += Math.abs(expected[offset + channel] - actual[offset + channel]);
                samples++;
              }
            }
          }
          return total / samples;
        }, rendered.toString("base64"));
        expect(difference, `${guide}: rendered screenshot pixels`).toBeLessThan(12);
      }
    }

    expect(missingAssets).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}
