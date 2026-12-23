const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("../../../node_modules/playwright");
const XLSX = require("../../apps/api/node_modules/xlsx");
const dotenv = require("../../apps/api/node_modules/dotenv");

const root = path.resolve(__dirname, "../../..");
const output = path.join(root, "project", "docs-site", "static", "img");
const apiEnv = dotenv.parse(fs.readFileSync(path.join(root, "project", "apps", "api", ".env")));
const username = process.env.DOCS_CAPTURE_USERNAME || apiEnv.AUTH_USERNAME;
const password = process.env.DOCS_CAPTURE_PASSWORD || apiEnv.AUTH_PASSWORD;
const origin = process.env.DOCS_CAPTURE_ORIGIN || "http://127.0.0.1:5173";
const viewport = { width: 1600, height: 1000 };
const escapeXml = (text) => String(text).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
})[char]);

function intersects(a, b, gap = 2) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

function annotate(name, targets) {
  const boxes = targets.map(({ label, box }) => ({
    label,
    x: Math.max(3, Math.round(box.x + 2)),
    y: Math.max(3, Math.round(box.y + 2)),
    width: Math.min(viewport.width - Math.max(3, Math.round(box.x + 2)) - 3, Math.round(box.width - 4)),
    height: Math.min(viewport.height - Math.max(3, Math.round(box.y + 2)) - 3, Math.round(box.height - 4)),
  }));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (intersects(boxes[i], boxes[j])) {
        throw new Error(`${name}: annotation borders overlap (${boxes[i].label}, ${boxes[j].label})`);
      }
    }
  }
  const markers = [];
  for (const box of boxes) {
    const options = [
      [box.x - 20, box.y - 20], [box.x + box.width + 20, box.y - 20],
      [box.x - 20, box.y + box.height + 20],
      [box.x + box.width + 20, box.y + box.height + 20],
      [box.x + box.width / 2, box.y - 20],
      [box.x + box.width / 2, box.y + box.height + 20],
    ];
    const marker = options.find(([x, y]) => {
      const circle = { x: x - 15, y: y - 15, width: 30, height: 30 };
      return circle.x >= 2 && circle.y >= 2 &&
        circle.x + circle.width < viewport.width - 2 &&
        circle.y + circle.height < viewport.height - 2 &&
        !boxes.some((other) => intersects(circle, other, 1)) &&
        !markers.some((other) => intersects(circle, other.box, 3));
    });
    if (!marker) throw new Error(`${name}: no unobstructed number location for ${box.label}`);
    markers.push({ x: Math.round(marker[0]), y: Math.round(marker[1]),
      box: { x: marker[0] - 15, y: marker[1] - 15, width: 30, height: 30 } });
  }
  const image = `${name}.png`;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${viewport.width}" height="${viewport.height}" viewBox="0 0 ${viewport.width} ${viewport.height}" role="img" aria-labelledby="title description">`,
    `  <title id="title">${escapeXml(name)}</title>`,
    `  <desc id="description">${escapeXml(boxes.map((box, index) => `${index + 1}: ${box.label}`).join("; "))}</desc>`,
    `  <image href="${image}" width="${viewport.width}" height="${viewport.height}" />`,
    ...boxes.map((box, index) =>
      `  <rect data-number="${index + 1}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="7" fill="none" stroke="#07539a" stroke-width="3" />`),
    ...markers.map(({ x, y }, index) =>
      `  <g><circle cx="${x}" cy="${y}" r="15" fill="#07539a" stroke="white" stroke-width="2" /><text x="${x}" y="${y + 6}" fill="white" font-family="Arial, sans-serif" font-size="18" font-weight="700" text-anchor="middle">${index + 1}</text></g>`),
    "</svg>",
  ].join("\n");
  fs.writeFileSync(path.join(output, `${name}-annotated.svg`), svg);
}

async function main() {
  if (!username || !password) throw new Error("Provide DOCS_CAPTURE_USERNAME and DOCS_CAPTURE_PASSWORD or a configured local API .env");
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await context.newPage();
  const demoFile = path.join(os.tmpdir(), `excel-translator-${process.pid}-docs.xlsx`);
  let demoJobId;
  const menu = () => page.getByRole("navigation", { name: "System Settings" });
  const section = async (label) => {
    await page.getByRole("button", { name: "System Settings", exact: true }).click();
    await menu().getByRole("button", { name: label, exact: true }).click();
    await page.getByRole("heading", { name: label, exact: true }).last().waitFor();
  };
  const filenameMasks = () => [];
  const capture = async (name, annotations, extraMasks = []) => {
    await page.evaluate(() => document.fonts.ready);
    await annotations[annotations.length - 1][1].first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.locator("main .history-filename .mantine-Text-root, main .job-file-name, main .recent-jobs-table tbody tr td:first-child .mantine-Text-root[title]")
      .evaluateAll((elements) => {
        const examples = [
          "Quality_Inspection_Log.xlsx",
          "Assembly_BOM.xlsx",
          "Work_Instruction.xlsx",
          "Production_Plan.xlsx",
        ];
        elements.forEach((element, index) => {
          element.textContent = examples[index % examples.length];
          element.removeAttribute("title");
        });
      });
    await page.locator(".shell-account-name").evaluateAll((elements) =>
      elements.forEach((element) => { element.textContent = "Production User"; }));
    await page.locator(".shell-account-email").evaluateAll((elements) =>
      elements.forEach((element) => { element.textContent = "user@example.com"; }));
    await page.locator(".profile-names h1").evaluateAll((elements) =>
      elements.forEach((element) => { element.textContent = "Production User"; }));
    await page.locator(".profile-names p").evaluateAll((elements) =>
      elements.forEach((element) => { element.textContent = "user@example.com"; }));
    await page.locator(".settings-user-detail input").evaluateAll((elements) =>
      elements.forEach((element) => {
        const label = element.id && document.querySelector(`label[for="${element.id}"]`);
        const text = label?.textContent || "";
        if (text.includes("Username")) element.value = "production.user";
        else if (text.includes("Full name")) element.value = "Production User";
        else if (text.includes("Email")) element.value = "user@example.com";
        else if (text.includes("Base")) element.value = "PLANT_A";
      }));
    await page.locator('main [aria-label="Users"] tbody tr').evaluateAll((rows) =>
      rows.forEach((row, index) => {
        const users = [
          ["production.user", "Production User", "user@example.com", "Plant A"],
          ["quality.lead", "Quality Lead", "quality@example.com", "Plant B"],
        ];
        Array.from(row.querySelectorAll("td")).slice(0, 4).forEach((cell, column) => {
          cell.textContent = users[index % users.length][column];
        });
      }));
    await page.locator('main [aria-label="Bases"] tbody tr td:first-child .mantine-Text-root')
      .evaluateAll((elements) =>
        elements.forEach((element, index) => {
          element.textContent = `PLANT_${String.fromCharCode(65 + index)}`;
        }));
    await page.locator(".vocabulary-group-identity").evaluateAll((groups) =>
      groups.forEach((group) => {
        const name = group.querySelector(".mantine-Text-root");
        if (name) name.textContent = "Manufacturing terms";
      }));
    await page.locator(".vocabulary-group-selector input").evaluateAll((elements) =>
      elements.forEach((element) => { element.value = "Manufacturing terms"; }));
    await page.locator(".vocabulary-page tbody tr").evaluateAll((rows) =>
      rows.forEach((row) => {
        const cells = row.querySelectorAll("td");
        if (cells[0]) cells[0].textContent = "\u68c0\u9a8c";
        if (cells[1]) cells[1].textContent = "Quality inspection";
      }));
    await page.locator(".mantine-Modal-title .mantine-Text-root[title]")
      .evaluateAll((elements) =>
        elements.forEach((element) => {
          element.textContent = "Quality_Inspection_Log.xlsx";
          element.removeAttribute("title");
        }));
    await page.locator(".notification-title").evaluateAll((elements) =>
      elements.forEach((element) => { element.textContent = "Translation update"; }));
    await page.locator(".notification-message").evaluateAll((elements) =>
      elements.forEach((element) => {
        element.textContent = "Quality_Inspection_Log.xlsx: check Translation history.";
      }));
    const targets = [];
    for (const [label, locator] of annotations) {
      const element = locator.first();
      await element.waitFor({ state: "visible", timeout: 8000 });
      const box = await element.boundingBox();
      if (!box || box.x < 0 || box.y < 0 ||
          box.x + box.width > viewport.width || box.y + box.height > viewport.height)
        throw new Error(`${name}: ${label} is outside the viewport (${JSON.stringify(box)})`);
      targets.push({ label, box });
    }
    annotate(name, targets);
    await page.screenshot({
      path: path.join(output, `${name}.png`),
      animations: "disabled",
      mask: extraMasks,
      maskColor: "#dae3eb",
    });
    console.log(`Captured ${name}: ${targets.map((target) => target.label).join(", ")}`);
  };
  try {
    await page.goto(`${origin}/excel-convert/index.html`);
    await page.getByRole("button", { name: "Sign in" }).waitFor();
    await capture("user-guide-sign-in", [
      ["Language", page.getByRole("textbox", { name: "Language" })],
      ["Username", page.getByRole("textbox", { name: "Username" })],
      ["Password", page.getByRole("textbox", { name: "Password" })],
      ["Sign in", page.getByRole("button", { name: "Sign in" })],
      ["Forgot password", page.getByRole("button", { name: "Forgot password?" })],
    ]);
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await capture("user-guide-password-recovery", [
      ["Email", page.getByRole("textbox", { name: "Email" })],
      ["Send reset link", page.getByRole("button", { name: "Send reset link" })],
      ["Back to sign in", page.getByRole("button", { name: "Back to sign in" })],
    ]);
    await page.getByRole("button", { name: "Back to sign in" }).click();
    await page.getByRole("textbox", { name: "Username" }).fill(username);
    await page.getByRole("textbox", { name: "Password" }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("heading", { name: "Translate a workbook" }).waitFor();
    await capture("user-guide-workspace", [
      ["Upload area", page.getByText("Drop your workbook here", { exact: true })],
      ["Browse files", page.getByRole("button", { name: "Browse files", exact: true })],
      ["Refresh", page.getByRole("button", { name: "Refresh" })],
      ["View all", page.getByRole("button", { name: "View all" })],
      ["Notifications", page.getByRole("button", { name: "Open notifications" })],
      ["System Settings", page.getByRole("button", { name: "System Settings" })],
      ["Language", page.getByRole("button", { name: "Change language" })],
    ], filenameMasks());

    const workbook = XLSX.utils.book_new();
    const qualitySheet = XLSX.utils.aoa_to_sheet([
      ["Quality inspection log", "", "", "", ""],
      ["Part number", "Operation", "Nominal", "Actual", "Result"],
      ["DEMO-001", "Length", 120.0, 120.1, "Pass"],
      ["DEMO-002", "Width", 45.0, 45.0, "Pass"],
      ["DEMO-003", "Thickness", 3.5, 3.6, "Review"],
      ["DEMO-004", "Hole position", 8.0, 8.0, "Pass"],
      ["DEMO-005", "Surface", "Smooth", "Smooth", "Pass"],
    ]);
    qualitySheet["!cols"] = [
      { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
    ];
    qualitySheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];
    qualitySheet["!autofilter"] = { ref: "A2:E7" };
    XLSX.utils.book_append_sheet(workbook, qualitySheet, "Quality check");
    XLSX.writeFile(workbook, demoFile);
    await page.locator('input[type="file"]').setInputFiles(demoFile);
    await capture("user-guide-workspace-file", [
      ["Change file", page.getByRole("button", { name: "Change file" })],
      ["Upload workbook", page.getByRole("button", { name: "Upload workbook" })],
    ], filenameMasks());
    const uploadResponse = page.waitForResponse((response) =>
      response.request().method() === "POST" &&
      /\/upload-sessions\/[0-9a-f-]+\/completion$/.test(new URL(response.url()).pathname),
    { timeout: 120000 });
    await page.getByRole("button", { name: "Upload workbook" }).click();
    const uploaded = await uploadResponse;
    if (!uploaded.ok()) throw new Error(`Demo workbook upload failed: HTTP ${uploaded.status()}`);
    const demoJob = await uploaded.json();
    if (typeof demoJob.id !== "string")
      throw new Error("Demo upload response did not identify the workbook");
    demoJobId = demoJob.id;
    await page.getByRole("button", { name: "Settings", exact: true }).waitFor({ timeout: 30000 });
    await capture("user-guide-workspace-job", [
      ["Settings", page.getByRole("button", { name: "Settings", exact: true })],
      ["Start", page.getByRole("button", { name: "Start", exact: true })],
    ], filenameMasks());
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const translationDialog = page.getByRole("dialog", { name: "Translation settings" });
    await capture("user-guide-translation-settings", [
      ["Worksheets", translationDialog.getByRole("textbox", { name: "Worksheets" })],
      ["Source language", translationDialog.getByRole("textbox", { name: "Source language" })],
      ["Target language", translationDialog.getByRole("textbox", { name: "Target language" })],
      ["Protected vocabulary", translationDialog.getByRole("textbox", { name: "Protected vocabulary" })],
      ["Save settings", translationDialog.getByRole("button", { name: "Save settings" })],
      ["Save and start", translationDialog.getByRole("button", { name: "Save and start" })],
    ], filenameMasks());
    await translationDialog.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Translation history", exact: true }).click();
    await page.getByRole("heading", { name: "Translation history" }).first().waitFor();
    await page.locator("main tbody tr").first().waitFor();
    await capture("user-guide-history", [
      ["Search", page.getByRole("searchbox", { name: "Search workbooks" })],
      ["Sort by file name", page.getByRole("button", { name: "Sort by File name" })],
      ["Rows per page", page.getByRole("textbox", { name: "Rows per page" })],
    ], filenameMasks());
    await page.getByRole("textbox", { name: "Rows per page" }).click();
    await page.getByRole("option", { name: "50" }).click();
    const row = page.locator("main tbody tr").filter({
      has: page.getByRole("button", { name: /^Preview translation / }),
    }).first();
    await row.waitFor({ state: "visible" });
    await row.getByRole("button", { name: /^Preview source/ }).scrollIntoViewIfNeeded();
    await capture("user-guide-history-actions", [
      ["Preview source", row.getByRole("button", { name: /^Preview source/ })],
      ["Download original", row.getByRole("button", { name: /^Download original/ })],
      ["Preview translation", row.getByRole("button", { name: /^Preview translation/ })],
      ["Download translation", row.getByRole("button", { name: /^Download (?!original)/ })],
      ["Delete", row.getByRole("button", { name: /^Delete / })],
    ], filenameMasks());
    await row.getByRole("button", { name: /^Delete / }).click();
    const deleteDialog = page.getByRole("dialog", { name: "Delete workbook?" });
    await deleteDialog.locator("p").evaluateAll((elements) =>
      elements.forEach((element) => {
        element.textContent = "This removes Quality_Inspection_Log.xlsx and its stored workbook files.";
      }));
    await capture("user-guide-history-delete", [
      ["Cancel", deleteDialog.getByRole("button", { name: "Cancel" })],
      ["Delete", deleteDialog.getByRole("button", { name: "Delete" })],
    ]);
    await deleteDialog.getByRole("button", { name: "Cancel" }).click();
    await page.reload();
    await page.getByRole("heading", { name: "Translation history" }).first().waitFor();
    await page.locator("main tbody tr").first().waitFor();
    const demoRow = page.locator("main tbody tr").filter({
      hasText: path.basename(demoFile),
    }).first();
    await demoRow.waitFor({ state: "visible" });
    await demoRow.getByRole("button", { name: /^Preview source/ }).click();
    const previewDialog = page.getByRole("dialog");
    const previewFrame = previewDialog.frameLocator("iframe");
    await previewDialog.getByText("Loading spreadsheet editor...").waitFor({
      state: "hidden",
      timeout: 120000,
    });
    await previewFrame.locator("canvas").first().waitFor({
      state: "visible",
      timeout: 120000,
    });
    await page.waitForTimeout(1500);
    await capture("user-guide-history-preview", [
      ["Preview version", previewDialog.getByRole("textbox", { name: "Preview version" })],
      ["Maximize preview", previewDialog.getByRole("button", { name: "Maximize preview" })],
    ]);
    await previewDialog.locator(".mantine-Modal-close").click();
    await previewDialog.waitFor({ state: "hidden" });

    await page.getByRole("button", { name: "System Settings", exact: true }).click();
    await menu().getByRole("button", { name: "Vocabulary" }).click();
    await page.getByRole("heading", { name: "Vocabulary" }).last().waitFor();
    await capture("user-guide-vocabulary", [
      ["New group", page.getByRole("button", { name: "New group" })],
      ["Vocabulary group", page.getByRole("textbox", { name: "Vocabulary group" })],
      ["Edit group", page.getByRole("button", { name: "Edit group" })],
      ["Add term", page.getByRole("button", { name: "Add term" })],
    ]);
    await page.getByRole("button", { name: "New group" }).click();
    const groupDialog = page.getByRole("dialog");
    await capture("user-guide-vocabulary-group", [
      ["Group name", groupDialog.getByRole("textbox", { name: "Group name" })],
      ["Description", groupDialog.getByRole("textbox", { name: "Description" })],
      ["Source language", groupDialog.getByRole("textbox", { name: "Source language" })],
      ["Target language", groupDialog.getByRole("textbox", { name: "Target language" })],
      ["Cancel", groupDialog.getByRole("button", { name: "Cancel" })],
      ["Save group", groupDialog.getByRole("button", { name: "Save group" })],
    ]);
    await groupDialog.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Add term", exact: true }).click();
    const termDialog = page.getByRole("dialog", { name: "Add protected term" });
    await capture("user-guide-vocabulary-term", [
      ["Source term", termDialog.getByRole("textbox", { name: "Source term" })],
      ["Translation", termDialog.getByRole("textbox", { name: "Translation" })],
      ["Cancel", termDialog.getByRole("button", { name: "Cancel" })],
      ["Add term", termDialog.getByRole("button", { name: "Add term" })],
    ]);
    await termDialog.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const termRemoval = page.getByRole("dialog", { name: "Confirm deletion" });
    await termRemoval.locator("p").evaluateAll((elements) =>
      elements.forEach((element) => {
        element.textContent = "Delete the Manufacturing terms group?";
      }));
    await capture("user-guide-vocabulary-delete", [
      ["Cancel", termRemoval.getByRole("button", { name: "Cancel" })],
      ["Delete", termRemoval.getByRole("button", { name: "Delete" })],
    ]);
    await termRemoval.getByRole("button", { name: "Cancel" }).click();

    await section("Users");
    await capture("user-guide-users", [
      ["Create user", page.getByRole("button", { name: "Create user" })],
      ["Search", page.getByRole("textbox", { name: "Search" })],
      ["Rows per page", page.getByRole("textbox", { name: "Rows per page" })],
    ]);
    await page.getByRole("button", { name: "Create user" }).click();
    const userDialog = page.getByRole("dialog");
    await capture("user-guide-users-create", [
      ["Username", userDialog.getByRole("textbox", { name: "Username" })],
      ["Full name", userDialog.getByRole("textbox", { name: "Full name" })],
      ["Email", userDialog.getByRole("textbox", { name: "Email" })],
      ["Base", userDialog.getByRole("textbox", { name: "Base" })],
      ["Password", userDialog.getByRole("textbox", { name: "Password" })],
      ["Save", userDialog.getByRole("button", { name: "Save" })],
    ]);
    await userDialog.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Assign base" }).first().click();
    const assignDialog = page.getByRole("dialog", { name: "Assign base" });
    await assignDialog.locator("form p").first().evaluate((element) => {
      element.textContent = "production.user";
    });
    await assignDialog.getByRole("textbox", { name: "Base" }).evaluate((element) => {
      element.value = "PLANT_A";
    });
    await capture("user-guide-users-assign", [
      ["Base", assignDialog.getByRole("textbox", { name: "Base" })],
      ["Cancel", assignDialog.getByRole("button", { name: "Cancel" })],
      ["Save", assignDialog.getByRole("button", { name: "Save" })],
    ]);
    await assignDialog.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "View", exact: true }).first().click();
    await page.getByRole("heading", { name: "User details", exact: true }).waitFor();
    await capture("user-guide-users-detail", [
      ["Username", page.getByRole("textbox", { name: "Username" })],
      ["Access level", page.getByRole("textbox", { name: "Access level" })],
      ["Save changes", page.getByRole("button", { name: "Save changes" })],
    ]);
    const resetButton = page.getByRole("button", { name: "Reset local password" });
    if (await resetButton.isVisible()) {
      await resetButton.click();
      const resetDialog = page.getByRole("dialog", { name: "Reset local password" });
      await capture("user-guide-users-reset-password", [
        ["New password", resetDialog.locator('input[autocomplete="new-password"]').first()],
        ["Confirm password", resetDialog.locator('input[autocomplete="new-password"]').nth(1)],
        ["Cancel", resetDialog.getByRole("button", { name: "Cancel" })],
        ["Reset password", resetDialog.getByRole("button", { name: "Reset password" })],
      ]);
      await resetDialog.getByRole("button", { name: "Cancel" }).click();
    }
    await page.getByRole("button", { name: "Back to users" }).click();

    await section("Bases");
    await capture("user-guide-bases", [
      ["Create base", page.getByRole("button", { name: "Create base" })],
      ["Search", page.getByRole("textbox", { name: "Search" })],
      ["Rows per page", page.getByRole("textbox", { name: "Rows per page" })],
    ]);
    await page.getByRole("button", { name: "Create base" }).click();
    const baseDialog = page.getByRole("dialog", { name: "Create base" });
    await capture("user-guide-bases-create", [
      ["Base acronym", baseDialog.getByRole("textbox", { name: "Base name (acronym)" })],
      ["Cancel", baseDialog.getByRole("button", { name: "Cancel" })],
      ["Save", baseDialog.getByRole("button", { name: "Save" })],
    ]);
    await baseDialog.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).first().click();
    const editBase = page.getByRole("dialog", { name: "Edit" });
    await editBase.getByRole("textbox", { name: "Base name (acronym)" }).evaluate((element) => {
      element.value = "PLANT_A";
    });
    await capture("user-guide-bases-edit", [
      ["Base acronym", editBase.getByRole("textbox", { name: "Base name (acronym)" })],
      ["Cancel", editBase.getByRole("button", { name: "Cancel" })],
      ["Save", editBase.getByRole("button", { name: "Save" })],
    ]);
    await editBase.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).first().click();
    const deleteBase = page.getByRole("dialog", { name: "Delete base?" });
    await deleteBase.locator("p").evaluateAll((elements) =>
      elements.forEach((element) => {
        element.textContent = "PLANT_A. Assigned bases cannot be deleted.";
      }));
    await capture("user-guide-bases-delete", [
      ["Cancel", deleteBase.getByRole("button", { name: "Cancel" })],
      ["Delete", deleteBase.getByRole("button", { name: "Delete" })],
    ]);
    await deleteBase.getByRole("button", { name: "Cancel" }).click();

    for (const [sectionName, asset, labels, masks] of [
      ["Access levels", "user-guide-access-levels", [
        ["Vocabulary sharing", page.getByText("Share vocabulary across Bases", { exact: true })],
        ["Save access policy", page.getByRole("button", { name: "Save access policy" })],
      ], []],
      ["Authentication", "user-guide-authentication", [
        ["Save authentication settings", page.getByRole("button", { name: "Save authentication settings" })],
      ], [page.locator("main input")]],
      ["Files & processing", "user-guide-files-processing", [
        ["Save file settings", page.getByRole("button", { name: "Save file settings" })],
      ], [page.locator("main input")]],
      ["Maintenance notices", "user-guide-maintenance", [
        ["Save maintenance schedule", page.getByRole("button", { name: "Save maintenance schedule" })],
      ], [page.locator("main input")]],
      ["Email settings", "user-guide-email-settings", [
        ["Email settings tab", page.getByRole("tab", { name: "Email settings" })],
        ["Reset message tab", page.getByRole("tab", { name: "Password reset message" })],
        ["Save email settings", page.getByRole("button", { name: "Save email settings" })],
      ], [page.locator("main input")]],
    ]) {
      await section(sectionName);
      await capture(asset, labels, masks);
    }
    await page.getByRole("tab", { name: "Password reset message" }).click();
    await capture("user-guide-email-message", [
      ["Save password reset message", page.getByRole("button", { name: "Save password reset message" })],
    ], [page.locator("main input"), page.locator("main textarea")]);
    await page.getByRole("button", { name: "Translate File", exact: true }).click();
    await page.getByRole("button", { name: "Open notifications" }).click();
    await capture("user-guide-notifications-preview", [
      ["Mark all as read", page.getByRole("button", { name: "Mark all as read" })],
      ["View all notifications", page.getByRole("button", { name: "View all notifications" })],
    ]);
    await page.getByRole("button", { name: "View all notifications" }).click();
    await page.getByRole("heading", { name: "Notifications" }).waitFor();
    await capture("user-guide-notifications", [
      ["Search notifications", page.getByRole("searchbox", { name: "Search notifications" })],
      ["Status filter", page.getByRole("combobox", { name: "Status filter" })],
      ["Group by", page.getByRole("combobox", { name: "Group by" })],
      ["Mark all read", page.getByRole("button", { name: "Mark all read" })],
      ["Delete shown", page.getByRole("button", { name: "Delete shown" })],
      ["Delete notification", page.locator("main .notification-delete").first()],
    ]);
    await page.getByRole("button", { name: "Account" }).click();
    await page.getByRole("menuitem", { name: "Profile" }).click();
    await page.getByRole("heading", { name: "Profile" }).first().waitFor();
    await capture("user-guide-profile", [
      ["Edit info", page.getByRole("button", { name: "Edit info" })],
      ["Overview", page.getByRole("tab", { name: "Overview" })],
      ["Account details", page.getByRole("tab", { name: "Account details" })],
    ], [page.locator("main tbody tr td:first-child")]);
    await page.getByRole("button", { name: "Edit info" }).click();
    await capture("user-guide-profile-account", [
      ["Username", page.getByRole("textbox", { name: "Username" })],
      ["Full name", page.getByRole("textbox", { name: "Full name" })],
      ["Email", page.getByRole("textbox", { name: "Email" })],
      ["Cancel", page.getByRole("button", { name: "Cancel" })],
      ["Save changes", page.getByRole("button", { name: "Save changes" })],
    ], [page.locator("main input")]);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Changelog" }).click();
    await page.getByRole("heading", { name: "Changelog" }).first().waitFor();
    await capture("user-guide-changelog", [
      ["Changelog title", page.getByRole("heading", { name: "Changelog" }).first()],
    ]);
  } finally {
    try {
      if (demoJobId) {
        const login = await context.request.post(`${origin}/api/auth/login`, {
          data: { username, password },
        });
        if (!login.ok()) throw new Error(`Demo job cleanup login failed: HTTP ${login.status()}`);
        const { access_token: token } = await login.json();
        if (typeof token !== "string") throw new Error("Demo job cleanup received no token");
        const deleted = await context.request.delete(`${origin}/api/jobs/${encodeURIComponent(demoJobId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!deleted.ok()) throw new Error(`Demo job cleanup failed: HTTP ${deleted.status()}`);
        console.log("Removed disposable documentation job");
      }
    } finally {
      await browser.close();
      fs.rmSync(demoFile, { force: true });
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
