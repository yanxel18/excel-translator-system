import { BadRequestException } from "@nestjs/common";
import { posix } from "node:path";
import JSZip = require("jszip");
import { resolvePartTarget, WorksheetPart } from "./worksheet-parts";
import { escapeXml, xmlText } from "./xml-text";

export const DRAWING_PARAGRAPH =
  /<(?:[A-Za-z_][\w.-]*:)?p\b(?![^>]*\/\s*>)[^>]*>[\s\S]*?<\/(?:[A-Za-z_][\w.-]*:)?p\s*>/g;
const attribute = (xml: string, name: string) =>
  xmlText(new RegExp(`(?:^|\\s)${name}=(['"])(.*?)\\1`).exec(xml)?.[2] ?? "");

export function enableShapeTextAutoFit(xml: string): string {
  return xml.replace(
    /<((?:[A-Za-z_][\w.-]*:)?bodyPr)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g,
    (_body, name: string, rawAttributes: string, rawChildren?: string) => {
      const prefix = name.includes(":") ? `${name.split(":")[0]}:` : "";
      let attributes = rawAttributes
        .replace(/\s+horzOverflow=(['"])[^'"]*\1/, "")
        .replace(/\s+vertOverflow=(['"])[^'"]*\1/, "")
        .replace(/\s+wrap=(['"])[^'"]*\1/, "");
      attributes += ' wrap="square" horzOverflow="overflow" vertOverflow="overflow"';

      const autoFitElements = new RegExp(
        `<${prefix}(?:noAutofit|normAutofit|spAutoFit)\\b[^>]*(?:\\/>|>[\\s\\S]*?<\\/${prefix}(?:noAutofit|normAutofit|spAutoFit)\\s*>)`,
        "g",
      );
      let children = (rawChildren ?? "").replace(autoFitElements, "");
      const autoFit = `<${prefix}spAutoFit/>`;
      const followingIndex = findFollowingBodyProperty(children, prefix);
      children = followingIndex === undefined
        ? children + autoFit
        : children.slice(0, followingIndex) + autoFit + children.slice(followingIndex);
      return `<${name}${attributes}>${children}</${name}>`;
    },
  );
}

const EMU_PER_POINT = 12700;
export const DRAWING_ANCHOR =
  /<((?:[A-Za-z_][\w.-]*:)?(?:twoCellAnchor|oneCellAnchor|absoluteAnchor))\b[^>]*>[\s\S]*?<\/\1\s*>/g;
export const DRAWING_ANCHOR_START =
  /^<(?:[A-Za-z_][\w.-]*:)?(?:twoCellAnchor|oneCellAnchor|absoluteAnchor)\b/;

export interface RowHeights {
  defaultHeight: number;
  heights: Map<number, number>;
}

export function worksheetRowHeights(sheetXml: string): RowHeights {
  const format = /<(?:[\w.-]+:)?sheetFormatPr\b([^>]*)>/.exec(sheetXml)?.[1] ?? "";
  const defaultHeight = Number(attribute(format, "defaultRowHeight")) || 15;
  const heights = new Map<number, number>();
  for (const [, attributes] of sheetXml.matchAll(/<(?:[\w.-]+:)?row\b([^>]*)>/g)) {
    const row = Number(attribute(attributes, "r"));
    if (!row) continue;
    if (attribute(attributes, "hidden") === "1" || attribute(attributes, "hidden") === "true")
      heights.set(row - 1, 0);
    else if (attribute(attributes, "ht")) heights.set(row - 1, Number(attribute(attributes, "ht")));
  }
  return { defaultHeight, heights };
}

const isWide = (code: number) =>
  (code >= 0x1100 && code <= 0x115f) ||
  (code >= 0x2e80 && code <= 0xa4cf) ||
  (code >= 0xac00 && code <= 0xd7a3) ||
  (code >= 0xf900 && code <= 0xfaff) ||
  (code >= 0xfe30 && code <= 0xfe4f) ||
  (code >= 0xff00 && code <= 0xff60) ||
  (code >= 0xffe0 && code <= 0xffe6) ||
  code > 0xffff;

/**
 * Excel does not re-run shape auto-fit when a workbook opens, so a translated
 * shape keeps its stored height until edited. Estimate the wrapped text height
 * (calibrated against Excel's own refit) and only ever grow the shape.
 */
export function growTranslatedShape(anchor: string, rows: RowHeights): string {
  if (/<(?:[\w.-]+:)?grpSp\b/.test(anchor)) return anchor;
  const shapes = anchor.match(/<(?:[\w.-]+:)?sp\b[^>]*>/g) ?? [];
  if (shapes.length !== 1) return anchor;
  const body = /<((?:[\w.-]+:)?bodyPr)\b([^>]*?)\/?>/.exec(anchor);
  const ext = /(<(?:[\w.-]+:)?xfrm\b[^>]*>[\s\S]*?<(?:[\w.-]+:)?ext\b[^>]*?\bcx=(['"]))(\d+)(\2[^>]*?\bcy=(['"]))(\d+)(\5)/.exec(anchor);
  if (!body || !ext) return anchor;
  const bodyAttributes = body[2];
  const vertical = attribute(bodyAttributes, "vert");
  if (vertical && vertical !== "horz") return anchor;
  if (/<(?:[\w.-]+:)?xfrm\b[^>]*\brot=(['"])-?[1-9]/.test(anchor)) return anchor;

  const inset = (name: string, fallback: number) => {
    const value = attribute(bodyAttributes, name);
    return (value === "" ? fallback : Number(value)) / EMU_PER_POINT;
  };
  const width = Number(ext[3]) / EMU_PER_POINT;
  const height = Number(ext[6]) / EMU_PER_POINT;
  const available = width - inset("lIns", 91440) - inset("rIns", 91440);
  if (available <= 1) return anchor;

  let textHeight = 0;
  for (const [paragraph] of anchor.matchAll(new RegExp(DRAWING_PARAGRAPH.source, "g"))) {
    const size = (Number(/<(?:[\w.-]+:)?(?:rPr|endParaRPr|defRPr)\b[^>]*\bsz=(['"])(\d+)\1/.exec(paragraph)?.[2]) || 1100) / 100;
    const meiryo = /<(?:[\w.-]+:)?latin\b[^>]*\btypeface=(['"])(?:Meiryo|メイリオ)/i.test(paragraph);
    const lineHeight = size * (meiryo ? 1.85 : 1.45);
    const narrowWidth = meiryo ? 0.55 : 0.53;
    const text = [...paragraph.matchAll(/<(?:[\w.-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?t\s*>/g)]
      .map((match) => xmlText(match[1]))
      .join("");
    const measure = (value: string) =>
      [...value].reduce((total, char) => total + (isWide(char.codePointAt(0)!) ? 1 : narrowWidth) * size, 0);
    let lineWidth = 0;
    let lines = 1;
    for (const word of text.split(/(?<=[\s\-/])/)) {
      const wordWidth = measure(word);
      if (lineWidth > 0 && lineWidth + measure(word.trimEnd()) > available) {
        lines++;
        lineWidth = 0;
      }
      lineWidth += wordWidth;
      while (lineWidth > available) {
        lines++;
        lineWidth -= available;
      }
    }
    textHeight += lines * lineHeight;
  }
  const required = Math.ceil(textHeight + inset("tIns", 45720) + inset("bIns", 45720));
  if (required <= height + 1) return anchor;

  const cy = Math.round(required * EMU_PER_POINT);
  let result =
    anchor.slice(0, ext.index) +
    ext[1] + ext[3] + ext[4] + cy + ext[7] +
    anchor.slice(ext.index + ext[0].length);
  const shapeStart = result.search(/<(?:[\w.-]+:)?sp\b/);
  const anchorExtent = /(<(?:[\w.-]+:)?ext\b[^>]*?\bcy=(['"]))\d+(\2)/.exec(result.slice(0, shapeStart));
  if (anchorExtent)
    result =
      result.slice(0, anchorExtent.index) +
      anchorExtent[1] + cy + anchorExtent[3] +
      result.slice(anchorExtent.index + anchorExtent[0].length);
  return updateAnchorBottom(result, Number(ext[6]), cy, rows);
}

function updateAnchorBottom(anchor: string, oldCy: number, newCy: number, rows: RowHeights): string {
  const element = (name: string, xml: string) =>
    new RegExp(`(<(?:[\\w.-]+:)?${name}\\b[^>]*>)(-?\\d+)(<\\/(?:[\\w.-]+:)?${name}\\s*>)`).exec(xml);
  const from = /<(?:[\w.-]+:)?from\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?from\s*>/.exec(anchor);
  const to = /<(?:[\w.-]+:)?to\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?to\s*>/.exec(anchor);
  if (!from || !to) return anchor;
  const toRow = element("row", to[0]);
  const toOffset = element("rowOff", to[0]);
  if (!toRow || !toOffset) return anchor;
  const rowHeight = (row: number) =>
    Math.round((rows.heights.get(row) ?? rows.defaultHeight) * EMU_PER_POINT);
  let row = Number(toRow[2]);
  let offset = Number(toOffset[2]) + (newCy - oldCy);
  while (offset > rowHeight(row) && row < 1048575) {
    offset -= rowHeight(row);
    row++;
  }
  const updated = to[0]
    .replace(toRow[0], toRow[1] + row + toRow[3])
    .replace(toOffset[0], toOffset[1] + offset + toOffset[3]);
  return anchor.slice(0, to.index) + updated + anchor.slice(to.index + to[0].length);
}

function findFollowingBodyProperty(xml: string, prefix: string): number | undefined {
  const names = new Set(["scene3d", "sp3d", "flatTx", "extLst"].map((name) => prefix + name));
  const tags = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/?[A-Za-z_][\w.:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  let depth = 0;
  for (const match of xml.matchAll(tags)) {
    const tag = match[0];
    if (/^<\//.test(tag)) { depth--; continue; }
    if (/^<[!?]/.test(tag)) continue;
    const name = /^<([^\s/>]+)/.exec(tag)?.[1];
    if (depth === 0 && name && names.has(name)) return match.index;
    if (!/\/\s*>$/.test(tag)) depth++;
  }
  return undefined;
}

export interface DrawingReference {
  sheet: string;
  relationships: string;
  id: string;
  part: string;
}
export async function drawingReferences(
  zip: JSZip,
  worksheets: WorksheetPart[],
): Promise<DrawingReference[]> {
  const result: DrawingReference[] = [];
  for (const { part: sheet } of worksheets) {
    const xml = await zip.file(sheet)!.async("string");
    const ids = new Set(
      [...xml.matchAll(/<(?:[\w.-]+:)?drawing\b([^>]*)\/?\s*>/g)].map((m) =>
        attribute(m[1], "r:id"),
      ),
    );
    if (!ids.size) continue;
    const relationships = posix.join(
      posix.dirname(sheet),
      "_rels",
      posix.basename(sheet) + ".rels",
    );
    const file = zip.file(relationships);
    if (!file)
      throw new BadRequestException(
        "Worksheet drawing relationships are missing.",
      );
    for (const match of (await file.async("string")).matchAll(
      /<Relationship\b([^>]*)\/?\s*>/g,
    )) {
      const id = attribute(match[1], "Id");
      if (
        !ids.has(id) ||
        attribute(match[1], "TargetMode") === "External" ||
        !attribute(match[1], "Type").endsWith("/drawing")
      )
        continue;
      const part = resolvePartTarget(sheet, attribute(match[1], "Target"));
      if (!zip.file(part))
        throw new BadRequestException("Worksheet drawing part is missing.");
      result.push({ sheet, relationships, id, part });
    }
  }
  return result;
}

export async function isolateDrawing(
  zip: JSZip,
  part: string,
  references: DrawingReference[],
): Promise<string> {
  let index = 1;
  let target: string;
  do {
    target = part.replace(/\.xml$/, `-translated-${index++}.xml`);
  } while (zip.file(target));
  zip.file(target, await zip.file(part)!.async("nodebuffer"));
  const rels = posix.join(
    posix.dirname(part),
    "_rels",
    posix.basename(part) + ".rels",
  );
  if (zip.file(rels))
    zip.file(
      posix.join(
        posix.dirname(target),
        "_rels",
        posix.basename(target) + ".rels",
      ),
      await zip.file(rels)!.async("nodebuffer"),
    );
  for (const reference of references) {
    let xml = await zip.file(reference.relationships)!.async("string");
    xml = xml.replace(
      /<Relationship\b([^>]*)\/?\s*>/g,
      (element, attributes) =>
        attribute(attributes, "Id") === reference.id
          ? element.replace(
              /\bTarget=(['"])(.*?)\1/,
              `Target="${escapeXml(posix.relative(posix.dirname(reference.sheet), target))}"`,
            )
          : element,
    );
    zip.file(reference.relationships, xml);
  }
  const types = zip.file("[Content_Types].xml");
  if (!types)
    throw new BadRequestException("Workbook content types are missing.");
  let xml = await types.async("string");
  const override = [...xml.matchAll(/<Override\b[^>]*\/?\s*>/g)].find(
    (m) => attribute(m[0].replace(/^<Override/, ""), "PartName") === "/" + part,
  )?.[0];
  if (!override)
    throw new BadRequestException("Drawing content type is missing.");
  xml = xml.replace(
    "</Types>",
    override.replace(
      /\bPartName=(['"])(.*?)\1/,
      `PartName="/${escapeXml(target)}"`,
    ) + "</Types>",
  );
  zip.file("[Content_Types].xml", xml);
  return target;
}
