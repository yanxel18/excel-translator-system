import {
  drawingReferences,
  DRAWING_ANCHOR,
  DRAWING_ANCHOR_START,
  DRAWING_PARAGRAPH,
  enableShapeTextAutoFit,
  growTranslatedShape,
  isolateDrawing,
  worksheetRowHeights,
} from "./drawing-text";
import { BadRequestException } from "@nestjs/common";
import JSZip = require("jszip");
import { hasAttribute, sharedStringIndex } from "./worksheet-cells";
import { selectWorksheets, WorksheetPart } from "./worksheet-parts";
import {
  escapeXml,
  removeEmptyTextRuns,
  removePhoneticAnnotations,
  replaceVisibleText,
  xmlText,
} from "./xml-text";

export interface WorkbookTranslation {
  id: string;
  translated: string;
}

export async function patchWorkbook(
  zip: JSZip,
  worksheets: WorksheetPart[],
  translations: WorkbookTranslation[],
  selectedSheets?: string[],
): Promise<Buffer> {
  const selected = selectWorksheets(worksheets, selectedSheets);
  const selectedParts = new Set(selected.map(({ part }) => part));
  const translatedValues = new Map(
    translations.map(({ id, translated }) => [id, translated]),
  );
  const selectedShared = new Set<number>();
  const preservedShared = new Set<number>();

  for (const { name, part } of worksheets) {
    const xml = await zip.file(part)!.async("string");
    const isSelected = selected.some((sheet) => sheet.name === name);
    for (const match of xml.matchAll(
      /<c\b(?![^>]*\/\s*>)([^>]*)>[\s\S]*?<\/c>/g,
    )) {
      if (!hasAttribute(match[1], "t", "s")) continue;
      const index = sharedStringIndex(match[0]);
      if (index === undefined)
        throw new BadRequestException(
          "The workbook contains an invalid shared string reference.",
        );
      if (/<f(?:\s[^>]*)?\s*\/?\s*>/.test(match[0])) {
        preservedShared.add(index);
      } else if (isSelected) {
        selectedShared.add(index);
      } else {
        preservedShared.add(index);
      }
    }
  }

  const clonedShared = new Map<number, number>();
  const sharedFile = zip.file("xl/sharedStrings.xml");
  if (sharedFile) {
    let xml = await sharedFile.async("string");
    const items = [...xml.matchAll(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g)];
    const clones: string[] = [];
    let sharedIndex = 0;
    xml = xml.replace(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g, (item) => {
      const index = sharedIndex++;
      const translated = translatedValues.get(`shared:${index}`);
      if (translated === undefined || !selectedShared.has(index)) return item;
      if (preservedShared.has(index)) {
        const nextIndex = items.length + clones.length;
        clonedShared.set(index, nextIndex);
        clones.push(
          removeEmptyTextRuns(removePhoneticAnnotations(replaceVisibleText(item, translated))),
        );
        return item;
      }
      return removeEmptyTextRuns(removePhoneticAnnotations(replaceVisibleText(item, translated)));
    });

    if (clones.length) {
      const closeTag = /<\/(?:[A-Za-z_][\w.-]*:)?sst\s*>/.exec(xml);
      if (!closeTag)
        throw new BadRequestException(
          "The workbook shared strings part is malformed.",
        );
      // The optional extension list must remain the last child of sst.
      const lastItemEnd = xml.lastIndexOf("</si>") + "</si>".length;
      const extension = /<(?:[A-Za-z_][\w.-]*:)?extLst\b/.exec(
        xml.slice(lastItemEnd, closeTag.index),
      );
      const insertAt = extension
        ? lastItemEnd + extension.index
        : closeTag.index;
      xml = xml.slice(0, insertAt) + clones.join("") + xml.slice(insertAt);
      xml = xml.replace(
        /\buniqueCount=(['"])(\d+)\1/,
        (_all, quote) =>
          `uniqueCount=${quote}${items.length + clones.length}${quote}`,
      );
    }
    zip.file("xl/sharedStrings.xml", xml);
  } else if (selectedShared.size) {
    throw new BadRequestException(
      "The workbook is missing shared strings referenced by a selected worksheet.",
    );
  }

  const translatedCells = new Map<string, Map<string, string>>();
  for (const part of selectedParts) {
    let xml = await zip.file(part)!.async("string");
    translatedCells.set(
      part,
      translatedCellValues(xml, part, translatedValues, selectedShared),
    );
    if (clonedShared.size) {
      xml = xml.replace(
        /<c\b(?![^>]*\/\s*>)([^>]*)>[\s\S]*?<\/c>/g,
        (cell, attributes) => {
          if (
            !hasAttribute(attributes, "t", "s") ||
            /<f(?:\s[^>]*)?\s*\/?\s*>/.test(cell)
          )
            return cell;
          const index = sharedStringIndex(cell);
          const replacement =
            index === undefined ? undefined : clonedShared.get(index);
          return replacement === undefined
            ? cell
            : cell.replace(/<v(?:\s[^>]*)?>\d+<\/v>/, (value) =>
                value.replace(/>\d+</, `>${replacement}<`),
              );
        },
      );
    }

    let stringIndex = 0;
    xml = xml.replace(
      /<c\b(?![^>]*\/\s*>)([^>]*)>[\s\S]*?<\/c>/g,
      (cell, attributes: string) => {
        if (!hasAttribute(attributes, "t", "str")) return cell;
        const id = `cell:${part}:${stringIndex++}`;
        if (/<f(?:\s[^>]*)?\s*\/?\s*>/.test(cell)) return cell;
        const translated = translatedValues.get(id);
        if (translated === undefined) return cell;
        return cell.replace(
          /(<v(?:\s[^>]*)?>)[\s\S]*?(<\/v>)/,
          (_value: string, open: string, close: string) =>
            open + escapeXml(translated) + close,
        );
      },
    );

    let inlineIndex = 0;
    xml = xml.replace(/<c\b(?![^>]*\/\s*>)[^>]*>[\s\S]*?<\/c>/g, (cell) => {
      const inlineIndexForCell = /<is(?:\s[^>]*)?>/.test(cell)
        ? inlineIndex++
        : undefined;
      if (
        inlineIndexForCell === undefined ||
        /<f(?:\s[^>]*)?\s*\/?\s*>/.test(cell)
      )
        return cell;
      const id = `inline:${part}:${inlineIndexForCell}`;
      const translated = translatedValues.get(id);
      if (translated === undefined) return cell;
      return cell.replace(
        /(<is(?:\s[^>]*)?>)([\s\S]*?)(<\/is>)/,
        (_all, open, content, close) =>
          open +
          removeEmptyTextRuns(removePhoneticAnnotations(replaceVisibleText(content, translated))) +
          close,
      );
    });
    zip.file(part, xml);
  }

  await refreshReferenceFormulaResults(
    zip,
    worksheets,
    selectedParts,
    translatedCells,
  );

  const references = await drawingReferences(zip, worksheets);
  for (const part of new Set(
    references
      .filter((reference) => selectedParts.has(reference.sheet))
      .map((reference) => reference.part),
  )) {
    const chosenReferences = references.filter(
      (reference) =>
        reference.part === part && selectedParts.has(reference.sheet),
    );
    const sharedWithOtherSheet = references.some(
      (reference) =>
        reference.part === part && !selectedParts.has(reference.sheet),
    );
    const target = sharedWithOtherSheet
      ? await isolateDrawing(zip, part, chosenReferences)
      : part;
    let index = 0;
    const rows = worksheetRowHeights(
      await zip.file(chosenReferences[0].sheet)!.async("string"),
    );
    const translateParagraphs = (xml: string) => {
      let changed = false;
      const result = xml.replace(
        new RegExp(DRAWING_PARAGRAPH.source, "g"),
        (paragraph) => {
          const translated = translatedValues.get(
            `drawing:${part}:${index++}`,
          );
          if (translated === undefined) return paragraph;
          changed = true;
          return replaceVisibleText(paragraph, translated);
        },
      );
      return { result, changed };
    };
    const xml = enableShapeTextAutoFit(
      (await zip.file(target)!.async("string")).replace(
        new RegExp(
          `${DRAWING_ANCHOR.source}|${DRAWING_PARAGRAPH.source}`,
          "g",
        ),
        (match) => {
          const { result, changed } = translateParagraphs(match);
          // Unwrapped shapes start wrapping below, so they need a new height too.
          const unwrapped = /<(?:[\w.-]+:)?bodyPr\b[^>]*\bwrap=(['"])none\1/.test(match);
          return (changed || unwrapped) && DRAWING_ANCHOR_START.test(match)
            ? growTranslatedShape(result, rows)
            : result;
        },
      ),
    );
    zip.file(target, xml);
  }

  await enableWorkbookRecalculation(zip);

  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

const CELL = /<c\b(?![^>]*\/\s*>)([^>]*)>[\s\S]*?<\/c>/g;
const FORMULA = /<f(?:\s[^>]*)?\s*\/?\s*>/;

function cellReference(attributes: string): string | undefined {
  return /(?:^|\s)r=(['"])\$?([A-Z]{1,3})\$?(\d+)\1/i
    .exec(attributes)
    ?.slice(2)
    .join("")
    .toUpperCase();
}

/** Map each translated non-formula cell in a worksheet to its new text. */
function translatedCellValues(
  xml: string,
  part: string,
  translatedValues: Map<string, string>,
  selectedShared: Set<number>,
): Map<string, string> {
  const values = new Map<string, string>();
  let stringIndex = 0;
  let inlineIndex = 0;
  for (const [cell, attributes] of xml.matchAll(new RegExp(CELL.source, "g"))) {
    const isString = hasAttribute(attributes, "t", "str");
    const isInline = /<is(?:\s[^>]*)?>/.test(cell);
    const id = isString
      ? `cell:${part}:${stringIndex++}`
      : isInline
        ? `inline:${part}:${inlineIndex++}`
        : undefined;
    if (FORMULA.test(cell)) continue;
    const reference = cellReference(attributes);
    if (!reference) continue;
    let translated: string | undefined;
    if (hasAttribute(attributes, "t", "s")) {
      const index = sharedStringIndex(cell);
      if (index !== undefined && selectedShared.has(index))
        translated = translatedValues.get(`shared:${index}`);
    } else if (id) {
      translated = translatedValues.get(id);
    }
    if (translated !== undefined) values.set(reference, translated);
  }
  return values;
}

/**
 * Excel Protected View and workbook previews show cached formula results
 * without recalculating. Update cached text results of formulas that only
 * reference a translated cell (for example `=M3` or `=Sheet1!$M$3`), including
 * chains of such references; other formulas keep their cached values and rely
 * on recalculation on open.
 */
async function refreshReferenceFormulaResults(
  zip: JSZip,
  worksheets: WorksheetPart[],
  selectedParts: Set<string>,
  translatedCells: Map<string, Map<string, string>>,
): Promise<void> {
  if (![...translatedCells.values()].some((values) => values.size)) return;
  const partsByName = new Map(
    worksheets.map(({ name, part }) => [name.toLowerCase(), part]),
  );
  const documents = new Map<string, string>();
  for (const part of selectedParts) {
    const file = zip.file(part);
    if (file) documents.set(part, await file.async("string"));
  }
  const changedParts = new Set<string>();
  const maximumPasses = 64;
  for (let pass = 0; pass < maximumPasses; pass++) {
    let changedInPass = false;
    for (const [part, xml] of documents) {
      const values = translatedCells.get(part) ?? new Map<string, string>();
      translatedCells.set(part, values);
      const next = xml.replace(
        new RegExp(CELL.source, "g"),
        (cell, attributes: string) => {
          if (!hasAttribute(attributes, "t", "str")) return cell;
          const formula = /<f(?:\s([^>]*))?>([\s\S]*?)<\/f>/.exec(cell);
          if (
            !formula ||
            /(?:^|\s)t=(['"])(?:shared|array|dataTable)\1/.test(formula[1] ?? "")
          )
            return cell;
          const target =
            /^\s*=?\s*(?:(?:'((?:[^']|'')+)'|([^'!:\s()]+))!)?\$?([A-Z]{1,3})\$?(\d+)\s*$/i.exec(
              xmlText(formula[2]),
            );
          const reference = cellReference(attributes);
          if (!target || !reference) return cell;
          const sheetName = target[1]?.replace(/''/g, "'") ?? target[2];
          const targetPart = sheetName
            ? partsByName.get(sheetName.toLowerCase())
            : part;
          const value = targetPart
            ? translatedCells
                .get(targetPart)
                ?.get(`${target[3]}${target[4]}`.toUpperCase())
            : undefined;
          if (value === undefined || values.get(reference) === value)
            return cell;
          values.set(reference, value);
          changedInPass = true;
          changedParts.add(part);
          return cell.replace(
            /(<v(?:\s[^>]*)?>)[\s\S]*?(<\/v>)|<v(?:\s[^>]*)?\/>/,
            (_value, open?: string, close?: string) =>
              (open ?? "<v>") + escapeXml(value) + (close ?? "</v>"),
          );
        },
      );
      documents.set(part, next);
    }
    if (!changedInPass) break;
  }
  for (const part of changedParts) zip.file(part, documents.get(part)!);
}

async function enableWorkbookRecalculation(zip: JSZip): Promise<void> {
  const workbookFile = zip.file("xl/workbook.xml");
  if (!workbookFile)
    throw new BadRequestException("The workbook metadata part is missing.");

  let xml = await workbookFile.async("string");
  const calculationProperties =
    /<((?:[A-Za-z_][\w.-]*:)?calcPr)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/;
  if (calculationProperties.test(xml)) {
    xml = xml.replace(
      calculationProperties,
      (_element, name: string, attributes: string, children?: string) => {
        let nextAttributes = attributes;
        nextAttributes = setXmlAttribute(nextAttributes, "calcMode", "auto");
        nextAttributes = setXmlAttribute(nextAttributes, "fullCalcOnLoad", "1");
        nextAttributes = setXmlAttribute(nextAttributes, "forceFullCalc", "1");
        return children === undefined
          ? `<${name}${nextAttributes}/>`
          : `<${name}${nextAttributes}>${children}</${name}>`;
      },
    );
  } else {
    const workbookRoot = /<((?:[A-Za-z_][\w.-]*:)?workbook)\b/.exec(xml)?.[1];
    if (!workbookRoot)
      throw new BadRequestException("The workbook metadata part is malformed.");
    const prefix = workbookRoot.includes(":")
      ? `${workbookRoot.split(":")[0]}:`
      : "";
    const properties = `<${prefix}calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/>`;
    // CT_Workbook requires calculation properties before these optional children.
    const laterChild = findLaterWorkbookChild(xml, prefix);
    if (laterChild !== undefined) {
      xml = xml.slice(0, laterChild) + properties + xml.slice(laterChild);
    } else {
      const closingRoot = `</${workbookRoot}>`;
      const closingIndex = xml.lastIndexOf(closingRoot);
      if (closingIndex < 0)
        throw new BadRequestException("The workbook metadata part is malformed.");
      xml = xml.slice(0, closingIndex) + properties + xml.slice(closingIndex);
    }
  }
  zip.file("xl/workbook.xml", xml);
}

function findLaterWorkbookChild(xml: string, prefix: string): number | undefined {
  const laterNames = new Set([
    "oleSize", "customWorkbookViews", "pivotCaches", "smartTagPr",
    "smartTagTypes", "webPublishing", "fileRecoveryPr", "webPublishObjects", "extLst",
  ].map((name) => prefix + name));
  // Scan tags at workbook depth only; earlier children can contain their own extLst.
  const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/?[A-Za-z_][\w.:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  let depth = 0;
  for (const match of xml.matchAll(tokens)) {
    const token = match[0];
    if (/^<\//.test(token)) { depth--; continue; }
    if (/^<[!?]/.test(token)) continue;
    const name = /^<([^\s/>]+)/.exec(token)?.[1];
    if (depth === 1 && name && laterNames.has(name)) return match.index;
    if (!/\/\s*>$/.test(token)) depth++;
  }
  return undefined;
}

function setXmlAttribute(attributes: string, name: string, value: string): string {
  const pattern = new RegExp(`(\\b${name}=)(['"])(.*?)\\2`);
  if (pattern.test(attributes))
    return attributes.replace(pattern, (_match, prefix: string) =>
      `${prefix}"${value}"`,
    );
  return `${attributes} ${name}="${value}"`;
}
