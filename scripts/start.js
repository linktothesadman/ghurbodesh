// Starts the whole GhurboDesh demo with one command: `npm run demo` in the project folder
// (or double-click run-demo.bat on Windows). It
//   1. checks the Node.js version,
//   2. installs or updates the packages of api/ and web/ when they are missing or out of date,
//   3. starts the API on a temporary database filled with the demo data (no MongoDB needed),
//   4. starts the website and opens it in the browser.
// Ctrl+C stops everything. The demo data resets on every start.
const { spawn, spawnSync, execSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const net = require("net");
const http = require("http");
const os = require("os");
const path = require("path");

const root = path.resolve(__dirname, "..");
const apiDir = path.join(root, "api");
const webDir = path.join(root, "web");
const isWindows = process.platform === "win32";
const children = [];

const say = (msg = "") => console.log(msg ? `[demo] ${msg}` : "");
function fail(msg) {
  console.error(`\n[demo] ${msg}\n`);
  stopAll(1);
}

// 1. Node.js version (Vite needs 20.19 or newer)
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 19) || major === 21) {
  fail(`Node.js ${process.versions.node} is too old. Install the LTS version from https://nodejs.org (22 or newer), then run this again.`);
}

// 2. Packages: reinstall when package-lock.json changed since the last install (e.g. after git pull).
// `npm ci` installs exactly what the lock file says and never edits it, so git pull keeps working.
function ensurePackages(dir, label) {
  const lock = path.join(dir, "package-lock.json");
  const stamp = path.join(dir, "node_modules", ".ghurbodesh-installed");
  const hash = crypto.createHash("sha1").update(fs.readFileSync(lock)).digest("hex");
  if (fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8") === hash) return;

  say(`Installing packages for the ${label} (first run or after an update, this can take a few minutes)...`);
  const npm = (args) => spawnSync(`npm ${args}`, { cwd: dir, stdio: "inherit", shell: true }).status === 0;
  if (!npm("ci --no-audit --no-fund")) {
    say(`"npm ci" failed for the ${label}, trying "npm install"...`);
    if (!npm("install --no-audit --no-fund")) fail(`Could not install the ${label}'s packages. Check your internet connection and run this again.`);
  }
  fs.writeFileSync(stamp, hash);
}

// Port from api/.env if it has one, else 5000
function apiPortFromEnv() {
  try {
    const m = fs.readFileSync(path.join(apiDir, ".env"), "utf8").match(/^\s*PORT\s*=\s*(\d+)/m);
    if (m) return Number(m[1]);
  } catch { /* no api/.env: that's fine */ }
  return 5000;
}

const portIsFree = (port) => new Promise((resolve) => {
  const srv = net.createServer().once("error", () => resolve(false)).once("listening", () => srv.close(() => resolve(true)));
  srv.listen(port, "127.0.0.1");
});
async function freePort(preferred) {
  for (let p = preferred; p < preferred + 50; p++) if (await portIsFree(p)) return p;
  fail(`No free port found near ${preferred}. Close other programs and try again.`);
}

const waitForApi = (port, ms) => new Promise((resolve) => {
  const until = Date.now() + ms;
  const tryOnce = () => {
    http.get({ host: "127.0.0.1", port, path: "/" }, (res) => { res.resume(); resolve(true); })
      .on("error", () => (Date.now() > until ? resolve(false) : setTimeout(tryOnce, 1000)));
  };
  tryOnce();
});

function run(file, args, cwd, env) {
  const child = spawn(process.execPath, [file, ...args], { cwd, env: { ...process.env, ...env }, stdio: "inherit" });
  children.push(child);
  return child;
}

// Ctrl+C reaches the child processes too, so give our own handler a moment before calling it a crash
const onUnexpectedExit = (child, label) => child.on("exit", (code) => setTimeout(() => {
  if (!stopping) fail(`${label} stopped (exit code ${code}). Read the messages above for the reason.`);
}, 500));

let stopping = false;
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      if (isWindows) execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
      else child.kill("SIGINT");
    } catch { /* already gone */ }
  }
  setTimeout(() => process.exit(code), isWindows ? 200 : 1500);
}
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

(async () => {
  console.log("\n  GhurboDesh demo\n  ---------------\n");
  ensurePackages(apiDir, "API");
  ensurePackages(webDir, "website");

  const apiPort = await freePort(apiPortFromEnv());
  const webPort = await freePort(5173);

  say("Starting the API with a fresh copy of the demo data...");
  say("(The very first run downloads a small MongoDB, about 100 MB. Please wait.)");
  // MongoDB is kept outside node_modules so a package update does not download it again
  const api = run("demo.js", [], apiDir, { PORT: String(apiPort), MONGOMS_DOWNLOAD_DIR: process.env.MONGOMS_DOWNLOAD_DIR || path.join(os.homedir(), ".cache", "mongodb-binaries") });
  onUnexpectedExit(api, "The API");

  if (!(await waitForApi(apiPort, 10 * 60 * 1000))) fail("The API did not start within 10 minutes. Read the messages above for the reason.");

  say("Starting the website...");
  const vite = path.join(webDir, "node_modules", "vite", "bin", "vite.js");
  const web = run(vite, ["--port", String(webPort), "--strictPort", "--open", "/demo"], webDir, { VITE_API_PROXY: `http://127.0.0.1:${apiPort}` });
  onUnexpectedExit(web, "The website");

  setTimeout(() => {
    console.log(`
  ==========================================================
   GhurboDesh is running

   Website:     http://localhost:${webPort}/demo   (opens by itself)
   API:         http://127.0.0.1:${apiPort}

   Sign in:     pick a demo account on the login page
                (all use the password demo1234)

   Keep this window open during the demo.
   Press Ctrl+C here to stop. The demo data resets each start.
  ==========================================================
`);
  }, 2500);
})().catch((err) => fail(err.message));
