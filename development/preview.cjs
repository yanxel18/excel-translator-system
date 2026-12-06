const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream");

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
function createPreviewServer(directory) {
  const root = fs.realpathSync(directory);
  return http.createServer(async (request, response) => {
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname); }
    catch { response.writeHead(400).end("Invalid URL"); return; }
    if (pathname === "/healthz" || pathname === "/preview/healthz") {
      response.writeHead(200, { "Content-Type": "text/plain" }).end("ok\n");
      return;
    }
    const relative = pathname.replace(/^\/preview(?:\/|$)/, "/").replace(/^\/+/, "");
    let file = path.resolve(root, relative || "index.html");
    const inside = (value) => value.startsWith(`${root}${path.sep}`);
    if (!inside(file)) { response.writeHead(403).end("Forbidden"); return; }
    try {
      file = await fs.promises.realpath(file);
      if (!inside(file)) { response.writeHead(403).end("Forbidden"); return; }
      const stat = await fs.promises.stat(file);
      if (!stat.isFile()) { response.writeHead(404).end("Not found"); return; }
      response.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        "Content-Length": stat.size,
        "X-Content-Type-Options": "nosniff",
      });
      if (request.method === "HEAD") { response.end(); return; }
      pipeline(fs.createReadStream(file), response, (error) => {
        if (error && error.code !== "ERR_STREAM_PREMATURE_CLOSE") console.error("Preview stream failed:", error.message);
      });
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") {
        response.writeHead(404).end("Not found");
      } else {
        console.error("Preview file failed:", error.message);
        response.writeHead(500).end("Preview file could not be read");
      }
    }
  });
}
module.exports = { createPreviewServer };
if (require.main === module) {
  const root = process.env.IBIS_ROOT || path.resolve(__dirname, "..", ".local", "ibis");
  const server = createPreviewServer(root);
  server.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
  server.listen(Number(process.env.PREVIEW_PORT) || 8081, "127.0.0.1", () => console.log("ibisOffice preview listening on loopback"));
}
