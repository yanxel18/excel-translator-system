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
}
