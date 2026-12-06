const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtemp, writeFile, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createPreviewServer } = require("./preview.cjs");

test("native preview serves subpath assets and rejects paths outside its root", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ibis-preview-test-"));
  await writeFile(path.join(root, "index.html"), "<title>Preview</title>");
  await writeFile(path.join(root, "editor.wasm"), Buffer.from([0, 97, 115, 109]));
  const server = createPreviewServer(root);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(`${origin}/healthz`)).status, 200);
    assert.equal((await fetch(`${origin}/preview/`)).status, 200);
    const wasm = await fetch(`${origin}/preview/editor.wasm`);
    assert.equal(wasm.headers.get("content-type"), "application/wasm");
    assert.deepEqual(Buffer.from(await wasm.arrayBuffer()), Buffer.from([0, 97, 115, 109]));
    assert.equal((await fetch(`${origin}/preview/missing.js`)).status, 404);
    assert.equal((await fetch(`${origin}/preview/%2e%2e%5csecret`)).status, 403);
    assert.equal((await fetch(`${origin}/preview/%ZZ`)).status, 400);
    assert.equal((await fetch(`${origin}/preview/`, { method: "POST" })).status, 405);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(root, { recursive: true });
  }
});
