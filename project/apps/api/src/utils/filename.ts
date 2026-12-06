export function normalizeUploadFilename(fileName: string): string {
  if (
    !fileName ||
    /[^\u0000-\u00ff]/.test(fileName) ||
    !/[^\u0000-\u007f]/.test(fileName)
  )
    return fileName;

  const decoded = Buffer.from(fileName, "latin1").toString("utf8");
  if (
    decoded.includes("\uFFFD") ||
    /[\u0000-\u001f\u007f-\u009f]/.test(decoded)
  )
    return fileName;
  return decoded;
}

export function workbookDownloadName(fileName: string, uploadedAt: Date, jobId: string, version: "original" | "translated"): string {
  const cleaned = fileName.replace(/\.xlsx$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f]/g, "_")
    .replace(/^\.+|[.\s]+$/g, "").trim();
  let stem = "";
  for (const character of cleaned || "workbook") {
    if (Buffer.byteLength(stem + character, "utf8") > 140) break;
    stem += character;
  }
  const timestamp = uploadedAt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return `${stem}_${timestamp}_${jobId}_${version}.xlsx`;
}
