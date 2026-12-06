const { spawn, spawnSync } = require("node:child_process");
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const api = path.join(root, "project", "apps", "api");
const web = path.join(root, "project", "apps", "web");
const dotenv = require(path.join(api, "node_modules", "dotenv"));
const env = { ...dotenv.config({ path: path.join(api, ".env"), quiet: true, processEnv: {} }).parsed, ...process.env };
const webEnv = { ...dotenv.config({ path: [path.join(web, ".env.local"), path.join(web, ".env")], quiet: true, processEnv: {} }).parsed, ...process.env };
webEnv.VITE_API_URL ??= "/api";
webEnv.VITE_PREVIEW_URL ??= "/preview/";
webEnv.API_BASE_PATH ??= env.BASE_PATH || "/excel-convert";
const database = new URL(env.DATABASE_URL);
const pgBin = env.PG_BIN || path.join(root, ".local", "postgresql", "pgsql", "bin");
const pgData = env.PG_DATA || path.join(root, ".local", "postgres-data");
const postgres = path.join(pgBin, process.platform === "win32" ? "postgres.exe" : "postgres");

if (!["localhost", "127.0.0.1"].includes(database.hostname)) {
  throw new Error("Native development requires a loopback DATABASE_URL.");
}
if (!existsSync(postgres) || !existsSync(path.join(pgData, "PG_VERSION"))) {
  throw new Error("Initialize native PostgreSQL first. See README: Native development.");
}
if (!existsSync(path.join(root, ".local", "ibis", "index.html"))) {
  throw new Error("Install the pinned ibisOffice web assets in .local/ibis first.");
}

const children = [];
let postgresChild;
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  if (postgresChild && postgresChild.exitCode === null && postgresChild.signalCode === null) {
    try {
      const owner = Number(readFileSync(path.join(pgData, "postmaster.pid"), "utf8").split(/\r?\n/, 1)[0]);
      if (owner === postgresChild.pid) {
        const shutdown = spawnSync(path.join(pgBin, process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl"),
          ["-D", pgData, "stop", "-m", "fast", "-w"], { stdio: "inherit" });
        if (shutdown.status !== 0) {
          console.error("PostgreSQL shutdown failed.");
          code = 1;
        }
      }
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("Could not verify PostgreSQL ownership:", error.message);
        code = 1;
      }
    }
  }
  for (const child of children.reverse()) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue;
    if (process.platform === "win32") {
      spawnSync("powershell.exe", ["-NoProfile", "-Command",
        `$all = Get-CimInstance Win32_Process; $ids = @(${child.pid}); do { $next = @($all | Where-Object { $_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids } | Select-Object -ExpandProperty ProcessId); $ids += $next } while ($next.Count -gt 0); $ids | Sort-Object -Descending | ForEach-Object { Stop-Process -Id $_ -ErrorAction SilentlyContinue }`],
        { stdio: "inherit" });
    } else child.kill("SIGTERM");
  }
  process.exit(code);
}
function start(label, command, args, cwd, environment = env) {
  console.log(`Starting ${label}`);
  const child = spawn(command, args, { cwd, env: environment, stdio: "inherit" });
  children.push(child);
  child.on("error", (error) => { console.error(`${label}: ${error.message}`); stop(1); });
  child.on("exit", (code) => { if (!stopping) { console.error(`${label} exited (${code}).`); stop(code || 1); } });
  return child;
}
async function main() {
  const status = spawnSync(path.join(pgBin, process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl"),
    ["-D", pgData, "status"], { stdio: "pipe" });
  if (status.status === 0) throw new Error("This native PostgreSQL cluster is already running. Stop its existing development stack before starting another.");
  if (status.status !== 3) throw new Error(`Could not check native PostgreSQL status: ${status.error?.message || status.stderr.toString().trim()}`);
  postgresChild = start("PostgreSQL", postgres, ["-D", pgData, "-h", "127.0.0.1", "-p", database.port || "5432"], root);
  const { Client } = require(path.join(api, "node_modules", "pg"));
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    const client = new Client({ connectionString: env.DATABASE_URL });
    try {
      await client.connect();
      ready = true;
    } catch (error) {
      if (attempt === 29) throw error;
    } finally { await client.end(); }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  const migration = spawnSync(process.execPath, [path.join(api, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: api, env, stdio: "inherit" });
  if (migration.status !== 0) throw new Error("Database migrations failed; application startup stopped.");
  start("API watch mode", process.execPath, [path.join(api, "node_modules", "@nestjs", "cli", "bin", "nest.js"), "start", "--watch"], api);
  start("web Vite", process.execPath, [path.join(web, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--strictPort"], web, webEnv);
  start("ibisOffice preview", process.execPath, [path.join(__dirname, "preview.cjs")], root);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
main().catch((error) => { console.error(error.message); stop(1); });
