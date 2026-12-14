import { expect, test } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const buildRoot = path.resolve("project", "docs-site", "build");
const basePath = "/excel-convert-docs/";
const guides = [
  "",
  "getting-started",
  "user-guide/translate-workbook",
  "user-guide/translation-history",
  "user-guide/vocabulary",
  "user-guide/system-settings",
  "user-guide/profile",
  "user-guide/notifications",
];

test("numbered screenshot borders and markers do not overlap", () => {
  const imageRoot = path.resolve("project", "docs-site", "static", "img");
  const overlays = readdirSync(imageRoot).filter((name) =>
    name.startsWith("user-guide-") && name.endsWith("-annotated.svg"),
  );
  expect(overlays.length).toBeGreaterThan(0);
  const overlaps = (
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number },
    gap: number,
  ) => a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
  for (const name of overlays) {
    const svg = readFileSync(path.join(imageRoot, name), "utf8");
    const borders = [...svg.matchAll(/<rect data-number="\d+" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)]
      .map(([, x, y, width, height]) => ({
        x: Number(x), y: Number(y), width: Number(width), height: Number(height),
      }));
    const markers = [...svg.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="15"/g)]
      .map(([, x, y]) => ({ x: Number(x) - 15, y: Number(y) - 15, width: 30, height: 30 }));
    expect(borders.length, name).toBeGreaterThan(0);
    expect(markers.length, name).toBe(borders.length);
    for (let i = 0; i < borders.length; i++) {
      for (let j = i + 1; j < borders.length; j++)
        expect(overlaps(borders[i], borders[j], 2), `${name}: borders ${i + 1}/${j + 1}`).toBe(false);
      for (let j = 0; j < markers.length; j++)
        expect(overlaps(borders[i], markers[j], 1), `${name}: border ${i + 1}/marker ${j + 1}`).toBe(false);
      for (let j = i + 1; j < markers.length; j++)
        expect(overlaps(markers[i], markers[j], 3), `${name}: markers ${i + 1}/${j + 1}`).toBe(false);
    }
  }
});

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
        const figureBox = await figures.nth(index).boundingBox();
        expect(figureBox, guide).not.toBeNull();
        if (!figureBox) throw new Error(`Figure is not visible: ${guide}`);
        expect(
          Math.abs(imageBox.x + imageBox.width / 2 - (figureBox.x + figureBox.width / 2)),
          `${guide}: screenshot centered within its figure`,
        ).toBeLessThan(2);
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
