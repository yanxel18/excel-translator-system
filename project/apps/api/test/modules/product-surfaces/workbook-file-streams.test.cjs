const assert = require("node:assert/strict");
const { test } = require("node:test");
const { mkdtemp, rm, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { once } = require("node:events");
const XLSX = require("xlsx");
const { ProductSurfacesService } = require("../../../dist/modules/product-surfaces/product-surfaces.service");
const { DatabaseJobManagementService } = require("../../../dist/modules/job-management/database-job-management.service");

async function bytes(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

test("workbook previews parse Unicode cells and multiple sheets", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "workbook-preview-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, "book.xlsx");
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([["Name", "Value"], ["日本語", 42]]),
    "Data",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([["備考"], ["確認済み"]]),
    "Notes",
  );
  await writeFile(path, XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }));
  const job = {
    id: "job",
    ownerId: "owner",
    fileName: "report.xlsx",
    sourcePath: path,
    outputPath: path,
    status: "COMPLETED",
  };
  const prisma = {
    translationJob: {
      findFirst: async ({ where }) => where.ownerId === job.ownerId ? job : null,
    },
  };

  assert.deepEqual(await new ProductSurfacesService(prisma).preview("job", "owner", "source"), {
    fileName: "report.xlsx",
    version: "source",
    sheets: [
      { name: "Data", rows: [["Name", "Value"], ["日本語", "42"]] },
      { name: "Notes", rows: [["備考"], ["確認済み"]] },
    ],
  });
});

test("authorized previews and downloads stream the stored workbook", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "workbook-stream-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, "book.xlsx");
  const contents = Buffer.from("PK-workbook bytes");
  await writeFile(path, contents);
  const job = {
    id: "job", ownerId: "owner", fileName: "report.xlsx",
    sourcePath: path, outputPath: path, status: "COMPLETED",
    createdAt: new Date("2026-12-05T00:00:00.000Z"),
  };
  const prisma = {
    translationJob: {
      findFirst: async ({ where }) => where.ownerId === job.ownerId ? job : null,
      findUnique: async () => job,
    },
  };
  const previews = new ProductSurfacesService(prisma);
  const jobs = new DatabaseJobManagementService(prisma, {}, {}, {});

  const preview = await previews.previewFile("job", "owner", "source");
  assert.equal(preview.size, contents.length);
  assert.deepEqual(await bytes(preview.stream), contents);
  const download = await jobs.getDownload("job", "owner");
  assert.equal(download.fileName, "report_20261205T000000Z_job_translated.xlsx");
  assert.equal(download.size, contents.length);
  assert.deepEqual(await bytes(download.stream), contents);

  await assert.rejects(() => previews.previewFile("job", "other", "source"), /Job not found/);
  await assert.rejects(() => jobs.getDownload("job", "other"), /do not own/);
  const interrupted = await previews.previewFile("job", "owner", "translated");
  interrupted.stream.destroy();
  await once(interrupted.stream, "close");
  assert.equal(interrupted.stream.closed, true);
  job.status = "PENDING";
  await assert.rejects(() => previews.previewFile("job", "owner", "translated"), /not ready/);
  await assert.rejects(() => jobs.getDownload("job", "owner"), /not ready/);
  job.status = "COMPLETED";
  await rm(path);
  await assert.rejects(() => previews.previewFile("job", "owner", "source"), /preview is unavailable/);
  await assert.rejects(() => jobs.getDownload("job", "owner"), /unavailable/);
});
