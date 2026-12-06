import type { Locale } from "../features/shared/locale";

export function translatedDownloadFilename(fileName: string, locale: Locale): string {
  const cleaned = fileName.replace(/\.xlsx$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f]/g, "_")
    .replace(/^\.+|[.\s]+$/g, "").trim();
  const encoder = new TextEncoder();
  let stem = "";
  for (const character of cleaned || "workbook") {
    if (encoder.encode(stem + character).length > 140) break;
    stem += character;
  }
  return `${stem}-${locale === "ja" ? "翻訳済み" : "translated"}.xlsx`;
}

/** Use the server's encoded filename when exposed by CORS; keep a safe fallback. */
export function downloadFilename(response: Response, fallback: string): string {
  const header = response.headers.get("Content-Disposition") ?? "";
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      const name = decodeURIComponent(encoded.trim());
      if (name && !/[\\/\u0000-\u001f\u007f-\u009f]/.test(name)) return name;
    } catch {
      // Use the existing fallback if a proxy provides an invalid header.
    }
  }
  return fallback;
}
