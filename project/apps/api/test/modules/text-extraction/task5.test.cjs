const assert = require("node:assert/strict");
const test = require("node:test");
const JSZip = require("jszip");
const {
  TextExtractionService,
} = require("../../../dist/modules/text-extraction/text-extraction.service");
const {
  TranslationService,
} = require("../../../dist/modules/translation/translation.service");
const {
  validateWorkbookOutput,
} = require("../../../dist/modules/workbook-ooxml/validator");

const contentTypes = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

const workbook = `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Selected" sheetId="1" r:id="rId1"/><sheet name="Other" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" calcMode="manual"/>
</workbook>`;

const workbookRelationships = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const sharedStrings = `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="3" uniqueCount="2">
  <si><r><rPr><b/></rPr><t>Rich</t></r><r><rPr><i/></rPr><t xml:space="preserve"> text</t></r></si>
  <si><t>Formula cached result</t></si>
</sst>`;

const styles = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts>
  <fonts count="1"><font><sz val="11"/></font></fonts>
  <fills count="1"><fill><patternFill patternType="none"/></fill></fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="1"><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
</styleSheet>`;

const selectedSheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1">
  <c r="A1" s="0" t="s"><v>0</v></c>
  <c r="B1" s="0" t="s"><f>CONCAT("Rich"," text")</f><v>0</v></c>
  <c r="F1" t="s"><f>"Formula cached result"</f><v>1</v></c>
  <c r="C1" s="0" t="inlineStr"><is><r><rPr><b/></rPr><t>Inline</t></r><r><rPr><i/></rPr><t xml:space="preserve"> text</t></r></is></c>
  <c r="D1" s="0"><v>42</v></c>
  <c r="E1" s="0"><f>SUM(D1,1)</f><v>43</v></c>
</row></sheetData></worksheet>`;

const otherSheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>`;

async function makeWorkbook({ includePackageRelationships = true } = {}) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", contentTypes);
  if (includePackageRelationships) {
    zip.file(
      "_rels/.rels",
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    );
  }
  zip.file("xl/workbook.xml", workbook);
  zip.file("xl/_rels/workbook.xml.rels", workbookRelationships);
  zip.file("xl/sharedStrings.xml", sharedStrings);
  zip.file("xl/styles.xml", styles);
  zip.file("xl/worksheets/sheet1.xml", selectedSheet);
  zip.file("xl/worksheets/sheet2.xml", otherSheet);
  return zip.generateAsync({ type: "nodebuffer" });
}

function services() {
  const extraction = new TextExtractionService();
  return { extraction, translation: new TranslationService(extraction) };
}

async function readZip(buffer) {
  return JSZip.loadAsync(buffer);
}

test("workbook validation rejects altered or truncated unmodified binary parts", async () => {
  const zip = await readZip(await makeWorkbook());
  zip.file("[Content_Types].xml", contentTypes.replace(
    "</Types>",
    '<Default Extension="bin" ContentType="application/octet-stream"/></Types>',
  ));
  zip.file("xl/media/example.bin", Buffer.alloc(65537, 42));
  const source = await zip.generateAsync({ type: "nodebuffer" });
  await validateWorkbookOutput(source, source, ["Selected"]);

  for (const bytes of [Buffer.alloc(65537, 43), Buffer.alloc(65536, 42)]) {
    const changed = await readZip(source);
    changed.file("xl/media/example.bin", bytes);
    const output = await changed.generateAsync({ type: "nodebuffer" });
    await assert.rejects(
      validateWorkbookOutput(source, output, ["Selected"]),
      /unexpected changes in xl\/media\/example.bin/,
    );
  }
});

test("extracts visible rich text but skips formula results and unselected worksheets", async () => {
  const { extraction } = services();
  const result = await extraction.extractTextFromXlsx(await makeWorkbook(), [
    "Selected",
  ]);

  assert.deepEqual(
    result.map(({ id, value }) => ({ id, value })),
    [
      { id: "shared:0", value: "Rich text" },
      { id: "inline:xl/worksheets/sheet1.xml:0", value: "Inline text" },
    ],
  );
});

test("translates non-formula string cells while preserving formulas and other worksheets", async () => {
  const zip = await readZip(await makeWorkbook());
  const sheetPath = "xl/worksheets/sheet1.xml";
  const sheet = await zip.file(sheetPath).async("string");
  zip.file(sheetPath, sheet.replace(
    "</row>",
    '<c r="G1" s="0" t="str"><v>Fish &amp;lt; &amp; chips &#x41;</v></c>' +
    '<c r="H1" t="str"><f>"Cached"</f><v>Cached</v></c>' +
    '<c r="I1" t="str"><v>Second</v></c></row>',
  ));
  const otherPath = "xl/worksheets/sheet2.xml";
  const other = (await zip.file(otherPath).async("string")).replace(
    "</row>", '<c r="B1" t="str"><v>Keep me</v></c></row>',
  );
  zip.file(otherPath, other);
  const source = await zip.generateAsync({ type: "nodebuffer" });
  const { extraction, translation } = services();
  const extracted = await extraction.extractTextFromXlsx(source, ["Selected"]);
  const strings = extracted.filter(({ source }) => source === "cell");
  assert.deepEqual(strings.map(({ value }) => value), ["Fish &lt; & chips A", "Second"]);
  const output = await readZip(await translation.patchOOXML(source, [
    { id: strings[0].id, translated: "  日本語 & <text>  " },
    { id: `cell:${sheetPath}:1`, translated: "Do not replace a formula" },
    { id: strings[1].id, translated: "Changed" },
  ], ["Selected"]));
  const selected = await output.file(sheetPath).async("string");
  assert.match(selected, /<c r="G1" s="0" t="str"><v>  日本語 &amp; &lt;text&gt;  <\/v><\/c>/);
  assert.match(selected, /<c r="H1" t="str"><f>"Cached"<\/f><v>Cached<\/v><\/c>/);
  assert.match(selected, /<c r="I1" t="str"><v>Changed<\/v><\/c>/);
  assert.equal(await output.file(otherPath).async("string"), other);
  await assert.rejects(translation.patchOOXML(source, [
    { id: strings[0].id, translated: "Invalid\u0001XML" },
  ], ["Selected"]), /XML/);
});

test("patches selected text while preserving rich runs, formulas, number formats, and other sheets", async () => {
  const { translation } = services();
  const source = await makeWorkbook();
  const original = await readZip(source);
  const originalOtherSheet = await original
    .file("xl/worksheets/sheet2.xml")
    .async("string");
  const originalStyles = await original.file("xl/styles.xml").async("string");
  const result = await translation.patchOOXML(
    source,
    [
      { id: "shared:0", translated: "Translated" },
      { id: "inline:xl/worksheets/sheet1.xml:0", translated: "Revised text" },
    ],
    ["Selected"],
  );
  const output = await readZip(result);
  const outputShared = await output
    .file("xl/sharedStrings.xml")
    .async("string");
  const outputSelectedSheet = await output
    .file("xl/worksheets/sheet1.xml")
    .async("string");
  const outputWorkbook = await output.file("xl/workbook.xml").async("string");

  assert.match(
    outputWorkbook,
    /<calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"\/>/,
  );

  assert.match(outputShared, /<t>Rich<\/t>/);
  assert.match(outputShared, /<t>Translated<\/t>/);
  assert.match(outputSelectedSheet, /<c r="A1" s="0" t="s"><v>2<\/v><\/c>/);
  assert.match(
    outputSelectedSheet,
    /<f>CONCAT\("Rich"," text"\)<\/f><v>0<\/v>/,
  );
  assert.match(outputSelectedSheet, /<f>"Formula cached result"<\/f><v>1<\/v>/);
  assert.match(outputSelectedSheet, /<f>SUM\(D1,1\)<\/f><v>43<\/v>/);
  assert.match(outputSelectedSheet, /<rPr><b\/><\/rPr><t>Revised text<\/t>/);
  // Excel rejects rich-text runs whose text is empty, so cleared runs are removed.
  assert.doesNotMatch(outputSelectedSheet, /<r>(?:(?!<\/r>)[\s\S])*<t[^>]*><\/t><\/r>/);
  assert.doesNotMatch(outputShared, /<r>(?:(?!<\/r>)[\s\S])*<t[^>]*><\/t><\/r>/);
  assert.match(outputShared, /<si><r><rPr><b\/><\/rPr><t>Translated<\/t><\/r><\/si>/);
  assert.equal(
    await output.file("xl/worksheets/sheet2.xml").async("string"),
    originalOtherSheet,
  );
  assert.equal(
    await output.file("xl/styles.xml").async("string"),
    originalStyles,
  );
});

test("removes stale phonetic annotations from translated shared-string copies", async () => {
  const zip = await readZip(await makeWorkbook());
  const sharedPath = "xl/sharedStrings.xml";
  const shared = await zip.file(sharedPath).async("string");
  zip.file(
    sharedPath,
    shared.replace(
      "</si>",
      '<rPh sb="0" eb="4"><t>ふりがな</t></rPh><phoneticPr fontId="1" type="noConversion"/></si>',
    ),
  );
  const source = await zip.generateAsync({ type: "nodebuffer" });
  const { translation } = services();
  const output = await readZip(
    await translation.patchOOXML(
      source,
      [{ id: "shared:0", translated: "Translated" }],
      ["Selected"],
    ),
  );
  const outputShared = await output.file(sharedPath).async("string");
  const strings = [...outputShared.matchAll(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g)].map(
    ([item]) => item,
  );

  assert.equal(strings.length, 3);
  assert.match(strings[0], /<rPh\b/);
  assert.match(strings[0], /<phoneticPr\b/);
  assert.match(strings[2], /Translated/);
  assert.doesNotMatch(strings[2], /<rPh\b|<phoneticPr\b/);
});

test("drops emptied rich-text runs that make Excel repair translated shared strings", async () => {
  const zip = await readZip(await makeWorkbook());
  const sharedPath = "xl/sharedStrings.xml";
  zip.file(
    sharedPath,
    (await zip.file(sharedPath).async("string")).replace(
      /<si><r>[\s\S]*?<\/si>/,
      '<si><r><t>作業順序</t></r><r><rPr><sz val="10"/><rFont val="ＭＳ Ｐゴシック"/><family val="3"/><charset val="128"/></rPr><t>・</t></r>' +
        '<r><rPr><sz val="10"/><rFont val="SimSun"/><charset val="134"/></rPr><t>作业内容</t></r><phoneticPr fontId="5"/></si>',
    ),
  );
  const source = await zip.generateAsync({ type: "nodebuffer" });
  const { translation } = services();
  const output = await readZip(
    await translation.patchOOXML(
      source,
      [{ id: "shared:0", translated: "Operation Sequence / Operation Content" }],
      ["Selected"],
    ),
  );
  const strings = [
    ...(await output.file(sharedPath).async("string")).matchAll(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g),
  ].map(([item]) => item);

  assert.equal(
    strings[2],
    "<si><r><t>Operation Sequence / Operation Content</t></r></si>",
  );
  assert.match(strings[0], /<t>作業順序<\/t>[\s\S]*<t>・<\/t>[\s\S]*<t>作业内容<\/t>/);
});

test("keeps one empty text element when a translated rich string is empty", async () => {
  const { translation } = services();
  const output = await readZip(
    await translation.patchOOXML(
      await makeWorkbook(),
      [{ id: "inline:xl/worksheets/sheet1.xml:0", translated: "" }],
      ["Selected"],
    ),
  );
  const sheet = await output.file("xl/worksheets/sheet1.xml").async("string");
  assert.match(sheet, /<c r="C1" s="0" t="inlineStr"><is><t><\/t><\/is><\/c>/);
});

test("refreshes cached results of formulas that directly reference translated cells", async () => {
  const zip = await readZip(await makeWorkbook());
  const sheetPath = "xl/worksheets/sheet1.xml";
  zip.file(
    sheetPath,
    (await zip.file(sheetPath).async("string")).replace(
      "</row>",
      '</row><row r="2">' +
        '<c r="G2" t="str"><f>A1</f><v>Rich text</v></c>' +
        '<c r="G3" t="str"><f>$C$1</f><v>Inline text</v></c>' +
        '<c r="G4" t="str"><f>Selected!A1</f><v>Rich text</v></c>' +
        "<c r=\"G5\" t=\"str\"><f>'Selected'!$A$1</f><v>Rich text</v></c>" +
        '<c r="G6" t="str"><f>G2</f><v>Rich text</v></c>' +
        '<c r="G7" t="str"><f>CONCAT(A1,"!")</f><v>Rich text!</v></c>' +
        '<c r="G8" t="str"><f t="shared" ref="G8:G9" si="0">A1</f><v>Rich text</v></c>' +
        '<c r="G10" t="str"><f>D1</f><v>42</v></c>' +
        '<c r="G11" t="str"><f>G12</f><v>Loop</v></c><c r="G12" t="str"><f>G11</f><v>Loop</v></c></row>',
    ),
  );
  const otherPath = "xl/worksheets/sheet2.xml";
  const other = (await zip.file(otherPath).async("string")).replace(
    "</row>",
    '<c r="C1" t="str"><f>Selected!A1</f><v>Rich text</v></c></row>',
  );
  zip.file(otherPath, other);
  const { translation } = services();
  const output = await readZip(
    await translation.patchOOXML(
      await zip.generateAsync({ type: "nodebuffer" }),
      [
        { id: "shared:0", translated: "Translated & <ok>" },
        { id: "inline:xl/worksheets/sheet1.xml:0", translated: "Revised text" },
      ],
      ["Selected"],
    ),
  );
  const sheet = await output.file(sheetPath).async("string");

  assert.match(sheet, /<c r="G2" t="str"><f>A1<\/f><v>Translated &amp; &lt;ok&gt;<\/v><\/c>/);
  assert.match(sheet, /<c r="G3" t="str"><f>\$C\$1<\/f><v>Revised text<\/v><\/c>/);
  assert.match(sheet, /<c r="G4" t="str"><f>Selected!A1<\/f><v>Translated &amp; &lt;ok&gt;<\/v>/);
  assert.match(sheet, /<c r="G5" t="str"><f>'Selected'!\$A\$1<\/f><v>Translated &amp; &lt;ok&gt;<\/v>/);
  assert.match(sheet, /<c r="G6" t="str"><f>G2<\/f><v>Translated &amp; &lt;ok&gt;<\/v><\/c>/);
  // Computed, shared, numeric, and circular formulas rely on recalculation on open.
  assert.match(sheet, /<c r="G11" t="str"><f>G12<\/f><v>Loop<\/v><\/c>/);
  assert.match(sheet, /<c r="G7" t="str"><f>CONCAT\(A1,"!"\)<\/f><v>Rich text!<\/v><\/c>/);
  assert.match(sheet, /<c r="G8" t="str"><f t="shared" ref="G8:G9" si="0">A1<\/f><v>Rich text<\/v><\/c>/);
  assert.match(sheet, /<c r="G10" t="str"><f>D1<\/f><v>42<\/v><\/c>/);
  assert.equal(await output.file(otherPath).async("string"), other);
  assert.match(
    await output.file("xl/workbook.xml").async("string"),
    /fullCalcOnLoad="1"/,
  );
});

test("adds automatic calculation properties when the workbook has none", async () => {
  const zip = await readZip(await makeWorkbook());
  zip.file(
    "xl/workbook.xml",
    (await zip.file("xl/workbook.xml").async("string")).replace(
      '<calcPr calcId="191029" calcMode="manual"/>',
      "",
    ),
  );
  const source = await zip.generateAsync({ type: "nodebuffer" });
  const { translation } = services();
  const output = await readZip(
    await translation.patchOOXML(source, [], ["Selected"]),
  );
  const outputWorkbook = await output.file("xl/workbook.xml").async("string");
  assert.match(
    outputWorkbook,
    /<calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"\/>/,
  );
});

test("inserts calculation properties before later workbook elements", async () => {
  const zip = await readZip(await makeWorkbook());
  zip.file("xl/workbook.xml", (await zip.file("xl/workbook.xml").async("string"))
    .replace('<calcPr calcId="191029" calcMode="manual"/>', '<pivotCaches/><extLst/>'));
  const { translation } = services();
  const output = await readZip(await translation.patchOOXML(
    await zip.generateAsync({ type: "nodebuffer" }), [], ["Selected"],
  ));
  assert.match(await output.file("xl/workbook.xml").async("string"),
    /<calcPr\b[^>]*\/><pivotCaches\/><extLst\/>/);
});

test("does not insert calculation properties into nested extension elements", async () => {
  const zip = await readZip(await makeWorkbook());
  const path = "xl/workbook.xml";
  zip.file(path, (await zip.file(path).async("string"))
    .replace("<sheets>", '<workbookPr><extLst/></workbookPr><sheets>')
    .replace('<calcPr calcId="191029" calcMode="manual"/>',
      '<pivotCaches/>'));
  const { translation } = services();
  const output = await readZip(await translation.patchOOXML(
    await zip.generateAsync({ type: "nodebuffer" }), [], ["Selected"],
  ));
  assert.match(await output.file(path).async("string"),
    /<\/sheets><calcPr\b[^>]*\/><pivotCaches\/>/);
});

test("rejects selected worksheets that do not exist in the workbook", async () => {
  const { translation } = services();

  await assert.rejects(
    translation.patchOOXML(await makeWorkbook(), [], ["Missing"]),
    /selected worksheet/i,
  );
});

test("does not return an archive when a translation makes worksheet XML invalid", async () => {
  const { translation } = services();

  await assert.rejects(
    translation.patchOOXML(
      await makeWorkbook(),
      [
        {
          id: "inline:xl/worksheets/sheet1.xml:0",
          translated: "Invalid\u0001XML",
        },
      ],
      ["Selected"],
    ),
    /OOXML|XML/i,
  );
});

test("rejects a generated workbook missing its package relationships", async () => {
  const { translation } = services();

  await assert.rejects(
    translation.patchOOXML(
      await makeWorkbook({ includePackageRelationships: false }),
      [],
      ["Selected"],
    ),
    /OOXML|relationship/i,
  );
});

test("preserves empty cells and places cloned shared strings before extension lists", async () => {
  const sourceZip = await readZip(await makeWorkbook());
  const sheetPath = "xl/worksheets/sheet1.xml";
  const sheet = await sourceZip.file(sheetPath).async("string");
  sourceZip.file(
    sheetPath,
    sheet.replace('<c r="A1"', '<c r="Z1" s="0"/><c r="A1"'),
  );
  const shared = await sourceZip.file("xl/sharedStrings.xml").async("string");
  sourceZip.file(
    "xl/sharedStrings.xml",
    shared.replace("</sst>", "<extLst></extLst></sst>"),
  );
  const source = await sourceZip.generateAsync({ type: "nodebuffer" });
  const { extraction, translation } = services();
  const extracted = await extraction.extractTextFromXlsx(source, ["Selected"]);
  assert.ok(extracted.some((item) => item.id === "shared:0"));
  const result = await translation.patchOOXML(
    source,
    [{ id: "shared:0", translated: "Translated" }],
    ["Selected"],
  );
  const output = await readZip(result);
  const outputSheet = await output.file(sheetPath).async("string");
  const outputShared = await output
    .file("xl/sharedStrings.xml")
    .async("string");
  assert.match(
    outputSheet,
    /<c r="Z1" s="0"\/><c r="A1" s="0" t="s"><v>2<\/v><\/c>/,
  );
  assert.ok(
    outputShared.indexOf("Translated") < outputShared.indexOf("<extLst>"),
  );
});

test("translates grouped shape paragraphs while isolating drawings shared with unselected sheets", async () => {
  const zip = await readZip(await makeWorkbook());
  const drawing = `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor><xdr:grpSp><xdr:sp><xdr:spPr><a:xfrm rot="120"><a:off x="100" y="200"/></a:xfrm><a:prstGeom prst="rightArrow"/></xdr:spPr><xdr:txBody><a:bodyPr/><a:lstStyle/><a:p/><a:p><a:r><a:rPr b="1"/><a:t>Shape</a:t></a:r><a:r><a:rPr i="1"/><a:t> text</a:t></a:r></a:p><a:p><a:r><a:t>Second paragraph</a:t></a:r></a:p></xdr:txBody></xdr:sp></xdr:grpSp><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`;
  const drawingWithSecondShape = drawing.replace(
    "</xdr:wsDr>",
    '<xdr:sp><xdr:txBody><a:bodyPr anchor="ctr"><a:normAutofit fontScale="95000"/><a:extLst/></a:bodyPr><a:lstStyle/><a:p><a:r><a:t>Ordinary shape</a:t></a:r></a:p></xdr:txBody></xdr:sp></xdr:wsDr>',
  );
  zip.file("xl/drawings/drawing1.xml", drawingWithSecondShape);
  for (const index of [1, 2]) {
    const path = `xl/worksheets/sheet${index}.xml`;
    zip.file(
      path,
      (await zip.file(path).async("string"))
        .replace(
          "<worksheet ",
          '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
        )
        .replace("</worksheet>", '<drawing r:id="draw1"/></worksheet>'),
    );
    zip.file(
      `xl/worksheets/_rels/sheet${index}.xml.rels`,
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="draw1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>',
    );
  }
  zip.file(
    "[Content_Types].xml",
    contentTypes.replace(
      "</Types>",
      '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>',
    ),
  );
  const source = await zip.generateAsync({ type: "nodebuffer" });
  const { extraction, translation } = services();
  const texts = (
    await extraction.extractTextFromXlsx(source, ["Selected"])
  ).filter((item) => item.source === "drawing");
  assert.deepEqual(
    texts.map((item) => item.value),
    ["Shape text", "Second paragraph", "Ordinary shape"],
  );
  const result = await translation.patchOOXML(
    source,
    texts.slice(0, 2).map((item, index) => ({
      id: item.id,
      translated: `Translated ${index}`,
    })),
    ["Selected"],
  );
  const output = await readZip(result);
  assert.equal(
    await output.file("xl/drawings/drawing1.xml").async("string"),
    drawingWithSecondShape,
  );
  const revised = await output
    .file("xl/drawings/drawing1-translated-1.xml")
    .async("string");
  assert.match(revised, /Translated 0/);
  assert.match(revised, /Translated 1/);
  assert.match(revised, /Ordinary shape/);
  assert.match(
    revised,
    /<a:bodyPr wrap="square" horzOverflow="overflow" vertOverflow="overflow"><a:spAutoFit\/><\/a:bodyPr>/,
  );
  assert.match(
    revised,
    /<a:bodyPr anchor="ctr" wrap="square" horzOverflow="overflow" vertOverflow="overflow"><a:spAutoFit\/><a:extLst\/><\/a:bodyPr>/,
  );
  assert.doesNotMatch(revised, /<a:normAutofit\b/);
  assert.match(revised, /<a:rPr b="1"\/>/);
  assert.match(
    revised,
    /<a:xfrm rot="120"><a:off x="100" y="200"\/><\/a:xfrm>/,
  );
  assert.match(
    await output.file("xl/worksheets/_rels/sheet1.xml.rels").async("string"),
    /drawing1-translated-1.xml/,
  );
  assert.doesNotMatch(
    await output.file("xl/worksheets/_rels/sheet2.xml.rels").async("string"),
    /translated/,
  );
});

test("grows translated ungrouped shapes so Excel shows wrapped text on first open", () => {
  const {
    growTranslatedShape,
    worksheetRowHeights,
  } = require("../../../dist/modules/workbook-ooxml/drawing-text");
  const rows = worksheetRowHeights(
    '<worksheet><sheetFormatPr defaultRowHeight="15"/><sheetData><row r="2" ht="20" customHeight="1"/></sheetData></worksheet>',
  );
  const anchor = (text, extra = "") =>
    `<xdr:twoCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>25400</xdr:rowOff></xdr:to>${extra}<xdr:sp><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="762000" cy="215900"/></a:xfrm></xdr:spPr><xdr:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"/><a:p><a:r><a:rPr sz="1000"><a:latin typeface="Meiryo UI"/></a:rPr><a:t>${text}</a:t></a:r></a:p></xdr:txBody></xdr:sp><xdr:clientData/></xdr:twoCellAnchor>`;

  const short = anchor("Timer").replace('cy="215900"', 'cy="254000"');
  assert.equal(growTranslatedShape(short, rows), short);

  // 60pt wide at 10pt Meiryo UI wraps to three 18.5pt lines (Excel refit: 55.33pt).
  const grown = growTranslatedShape(anchor("Constant temperature bath."), rows);
  const cy = Number(/cy="(\d+)"/.exec(grown)[1]);
  assert.ok(cy >= 55 * 12700 && cy <= 58 * 12700, `unexpected height ${cy}`);
  assert.match(grown, /<a:off x="0" y="0"\/><a:ext cx="762000"/);
  assert.match(grown, /<xdr:from><xdr:col>0<\/xdr:col><xdr:colOff>0<\/xdr:colOff><xdr:row>0<\/xdr:row><xdr:rowOff>0<\/xdr:rowOff><\/xdr:from>/);
  // Bottom moves from row index 1 + 2pt across row index 1 (20pt) and 2 (15pt default).
  const to = /<xdr:to>[\s\S]*?<xdr:row>(\d+)<\/xdr:row><xdr:rowOff>(\d+)/.exec(grown);
  let expectedRow = 1;
  let expectedOffset = 25400 + cy - 215900;
  for (const height of [20, 15, 15, 15]) {
    if (expectedOffset <= height * 12700) break;
    expectedOffset -= height * 12700;
    expectedRow++;
  }
  assert.deepEqual([Number(to[1]), Number(to[2])], [expectedRow, expectedOffset]);
  assert.ok(expectedRow > 1);

  const grouped = anchor("Constant temperature bath.").replace("<xdr:sp>", "<xdr:grpSp><xdr:sp>").replace("</xdr:sp>", "</xdr:sp></xdr:grpSp>");
  assert.equal(growTranslatedShape(grouped, rows), grouped);
  const vertical = anchor("Constant temperature bath.").replace('wrap="square"', 'wrap="square" vert="eaVert"');
  assert.equal(growTranslatedShape(vertical, rows), vertical);
  // A shape that did not wrap before gets wrapped output, so it is sized for wrapping.
  const unwrapped = anchor("Constant temperature bath.").replace('wrap="square"', 'wrap="none"');
  assert.notEqual(growTranslatedShape(unwrapped, rows), unwrapped);
});

test("shape text options enable wrapping, overflow and resize-to-fit on every text body", () => {
  const { enableShapeTextAutoFit } = require("../../../dist/modules/workbook-ooxml/drawing-text");
  const xml = '<a:bodyPr wrap="none" vertOverflow="clip" anchor="t"/><a:bodyPr rtlCol="0"><a:normAutofit/></a:bodyPr>';
  assert.equal(
    enableShapeTextAutoFit(xml),
    '<a:bodyPr anchor="t" wrap="square" horzOverflow="overflow" vertOverflow="overflow"><a:spAutoFit/></a:bodyPr>' +
      '<a:bodyPr rtlCol="0" wrap="square" horzOverflow="overflow" vertOverflow="overflow"><a:spAutoFit/></a:bodyPr>',
  );
});
