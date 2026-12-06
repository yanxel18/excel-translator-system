const { test } = require("node:test");
const assert = require("node:assert/strict");
const { downloadFilename, translatedDownloadFilename } = require("../../../src/api/download-filename.ts");

test("translated downloads use a short suffix based on the UI language", () => {
  assert.equal(translatedDownloadFilename("H12312.xlsx", "en"), "H12312-translated.xlsx");
  assert.equal(translatedDownloadFilename("H12312.xlsx", "ja"), "H12312-翻訳済み.xlsx");
  assert.equal(translatedDownloadFilename("H12312.xlsx", "zh"), "H12312-translated.xlsx");
  assert.equal(translatedDownloadFilename("工程表.XLSX", "ja"), "工程表-翻訳済み.xlsx");
});

test("translated download names remain safe and bounded without splitting Unicode", () => {
  assert.equal(translatedDownloadFilename("../a:b?.xlsx", "en"), "_a_b_-translated.xlsx");
  assert.equal(translatedDownloadFilename(".xlsx", "ja"), "workbook-翻訳済み.xlsx");
  const name = translatedDownloadFilename("𠮷".repeat(100) + ".xlsx", "ja");
  assert.equal(name, "𠮷".repeat(35) + "-翻訳済み.xlsx");
});

test("original downloads retain the encoded server filename", () => {
  const name = "工程表_20261205Z_job_original.xlsx";
  const response = new Response(null, {
    headers: { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}` },
  });
  assert.equal(downloadFilename(response, "fallback.xlsx"), name);
});
