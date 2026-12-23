const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const appUrl = (process.env.EXCEL_TRANSLATOR_APP_URL ?? "/excel-convert/")
  .replace(/&/g, "&amp;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#x27;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;");

for (const locale of ["en", "ja"]) {
  test(`${locale} documentation return link describes same-tab navigation`, () => {
    const localeDirectory = locale === "ja" ? "ja" : "";
    const html = fs.readFileSync(
      path.join(__dirname, "..", "build", localeDirectory, "docs", "reference", "access-control", "index.html"),
      "utf8",
    );
    const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? [];
    const anchor = anchors.find((candidate) =>
      candidate.includes(`href="${appUrl}"`) && candidate.includes("navbar__link"));
    assert.ok(anchor, "documentation should link back to the application");
    assert.match(anchor, /\btarget="_self"/);
    assert.doesNotMatch(anchor, /<svg\b[^>]*\baria-label=/);
  });

  test(`${locale} docs use the translation-system mark in the navbar and favicon`, () => {
    const localeDirectory = locale === "ja" ? "ja" : "";
    const html = fs.readFileSync(
      path.join(__dirname, "..", "build", localeDirectory, "docs", "index.html"),
      "utf8",
    );
    const localePrefix = locale === "ja" ? "/ja" : "";
    const markUrl = `/excel-convert-docs${localePrefix}/img/translation-system-mark.svg`;
    const references = [...html.matchAll(/(href|src)="([^"]*translation-system-mark\.svg)"/g)]
      .map(([, attribute, url]) => ({attribute, url}));
    assert.ok(references.some(({attribute}) => attribute === "href"), "favicon should use the translation mark");
    assert.ok(references.some(({attribute}) => attribute === "src"), "navbar should use the translation mark");
    assert.ok(references.every(({url}) => url === markUrl), "brand asset URL should use the locale base path");
    assert.ok(
      fs.existsSync(path.join(__dirname, "..", "build", localeDirectory, "img", "translation-system-mark.svg")),
      "the translation mark should be copied to the build",
    );
  });

  test(`${locale} database and BOM references are built and linked`, () => {
    const localeDirectory = locale === "ja" ? "ja" : "";
    const localePrefix = locale === "ja" ? "/ja" : "";
    const docs = path.join(__dirname, "..", "build", localeDirectory, "docs");
    const home = fs.readFileSync(path.join(docs, "index.html"), "utf8");
    const pages = [
      ["database-design", locale === "ja" ? "データベース構成とテーブル設計" : "Database architecture and table designs"],
      ["bill-of-materials", locale === "ja" ? "ソフトウェアとインフラの構成部品表" : "Software and infrastructure bill of materials"],
    ];
    for (const [slug, title] of pages) {
      const url = `/excel-convert-docs${localePrefix}/docs/reference/${slug}`;
      const html = fs.readFileSync(path.join(docs, "reference", slug, "index.html"), "utf8");
      assert.ok(home.includes(`href="${url}"`), `Home page should link to ${url}`);
      assert.ok(html.includes(title), `${url} should contain its localized title`);
      assert.ok(html.includes(`href="${url}"`), `Sidebar should link to ${url}`);
    }
  });
}

test("Mermaid diagrams keep labels visible and center within their panels", () => {
  const docsRoot = path.join(__dirname, "..");
  const config = fs.readFileSync(path.join(docsRoot, "docusaurus.config.ts"), "utf8");
  const css = fs.readFileSync(path.join(docsRoot, "src", "css", "custom.css"), "utf8");

  assert.match(config, /nodeSpacing:\s*70/);
  assert.match(config, /rankSpacing:\s*65/);
  assert.match(config, /wrappingWidth:\s*180/);
  assert.match(css, /\.docusaurus-mermaid-container\s*> svg\s*{[\s\S]*?margin-inline:\s*auto;/);
  assert.match(css, /\.docusaurus-mermaid-container\s+:is\(\.nodeLabel,\s*\.edgeLabel\)\s+p\s*{[\s\S]*?margin:\s*0;/);
});

test("history preview documentation waits for a live synthetic workbook", () => {
  const docsRoot = path.join(__dirname, "..");
  const capture = fs.readFileSync(
    path.join(docsRoot, "scripts", "capture-system-screenshots.cjs"),
    "utf8",
  );
  const english = fs.readFileSync(
    path.join(docsRoot, "docs", "user-guide", "translation-history.mdx"),
    "utf8",
  );
  const japanese = fs.readFileSync(
    path.join(docsRoot, "i18n", "ja", "docusaurus-plugin-content-docs", "current", "user-guide", "translation-history.mdx"),
    "utf8",
  );

  assert.match(capture, /frameLocator\("iframe"\)/);
  assert.match(capture, /previewFrame\.locator\("canvas"\)/);
  assert.match(capture, /demoRow/);
  assert.match(english, /synthetic quality-inspection data/i);
  assert.match(japanese, /合成の品質検査データ/);
  assert.doesNotMatch(english, /Workbook contents are obscured/);
  assert.doesNotMatch(japanese, /ブックの内容は非表示/);
});
