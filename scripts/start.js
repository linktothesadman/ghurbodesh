// Starts GhurboDesh with one command: `npm start` in the project folder (or double-click run-demo.bat on Windows).
//   1. checks the Node.js version,
//   2. installs or updates the packages of api/ and web/ when they are missing or out of date,
//   3. creates api/.env the first time (with a sign-in secret of its own),
//   4. builds the website,
//   5. starts the API on a real MongoDB that keeps its data (see api/local.js) and serves the website with it
//      on one address, http://localhost:5000, then opens the browser.
// Ctrl+C stops everything. Data is kept between starts; `npm run reset` loads the demo data again.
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
const reset = process.argv.includes("--reset");
const children = [];

const say = (msg) => console.log(`[start] ${msg}`);
function fail(msg) {
  console.error(`\n[start] ${msg}\n`);
  stopAll(1);
}

// 1. Node.js version (the website build needs 20.19 or newer)
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 19) || major === 21) {
  console.error(`\nNode.js ${process.versions.node} is too old. Install the LTS version from https://nodejs.org (22 or newer), then run this again.\n`);
  process.exit(1);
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

// 3. api/.env: copied from .env.example the first time, with a random JWT_SECRET so sign-ins survive restarts
function ensureEnv() {
  const envFile = path.join(apiDir, ".env");
  if (!fs.existsSync(envFile)) {
    fs.copyFileSync(path.join(apiDir, ".env.example"), envFile);
    say("Created api/.env from api/.env.example.");
  }
  let env = fs.readFileSync(envFile, "utf8");
  if (!/^[ \t]*JWT_SECRET[ \t]*=[ \t]*\S+/m.test(env)) {
    const line = `JWT_SECRET=${crypto.randomBytes(32).toString("hex")}`;
    env = /^[ \t]*JWT_SECRET[ \t]*=.*$/m.test(env) ? env.replace(/^[ \t]*JWT_SECRET[ \t]*=.*$/m, line) : `${env.trimEnd()}\n${line}\n`;
    fs.writeFileSync(envFile, env);
    say("Saved a sign-in secret (JWT_SECRET) in api/.env.");
  }
}

// Always the same address, whatever PORT an older api/.env has
const PORT = 5000;

const portIsFree = (port) => new Promise((resolve) => {
  const srv = net.createServer().once("error", () => resolve(false)).once("listening", () => srv.close(() => resolve(true)));
  srv.listen(port);
});

const waitForApi = (port, ms) => new Promise((resolve) => {
  const until = Date.now() + ms;
  const tryOnce = () => {
    http.get({ host: "127.0.0.1", port, path: "/api" }, (res) => { res.resume(); resolve(true); })
      .on("error", () => (Date.now() > until ? resolve(false) : setTimeout(tryOnce, 1000)));
  };
  tryOnce();
});

function openBrowser(url) {
  const cmd = isWindows ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  try { execSync(cmd, { stdio: "ignore" }); } catch { /* no browser here: the address is printed below */ }
}

let stopping = false;
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  const alive = () => children.filter((c) => c.exitCode === null && c.signalCode === null);
  // Ctrl+C already reaches the API and the database on Windows; elsewhere pass it on.
  if (!isWindows) alive().forEach((c) => c.kill("SIGINT"));
  const started = Date.now();
  const timer = setInterval(() => {
    if (alive().length && Date.now() - started < 8000) return; // let MongoDB save and shut down cleanly
    clearInterval(timer);
    for (const c of alive()) {
      try { if (isWindows) execSync(`taskkill /pid ${c.pid} /T /F`, { stdio: "ignore" }); else c.kill("SIGKILL"); } catch { /* gone */ }
    }
    process.exit(code);
  }, 200);
}
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

(async () => {
  console.log("\n  GhurboDesh\n  ----------\n");
  ensurePackages(apiDir, "API");
  ensurePackages(webDir, "website");
  ensureEnv();
  const port = PORT;

  // 4. Build the website (the API serves it)
  say("Building the website...");
  const build = spawnSync(process.execPath, [path.join(webDir, "node_modules", "vite", "bin", "vite.js"), "build", "--logLevel", "warn"], { cwd: webDir, stdio: "inherit" });
  if (build.status !== 0) fail("The website did not build. Read the messages above for the reason.");

  if (!(await portIsFree(port))) {
    fail(`Port ${port} is already in use. Close the other GhurboDesh window (or the program using port ${port}) and run this again.`);
    return;
  }

  // 5. API + database
  say("Starting the database and the API...");
  const api = spawn(process.execPath, ["local.js", ...(reset ? ["--reset"] : [])], {
    cwd: apiDir,
    stdio: "inherit",
    // the MongoDB download is kept outside node_modules so a package update does not download it again
    env: { ...process.env, PORT: String(port), MONGOMS_DOWNLOAD_DIR: process.env.MONGOMS_DOWNLOAD_DIR || path.join(os.homedir(), ".cache", "mongodb-binaries") },
  });
  children.push(api);
  api.on("exit", (code) => setTimeout(() => { if (!stopping) fail(`The API stopped (exit code ${code}). Read the messages above for the reason.`); }, 500));

  if (!(await waitForApi(port, 10 * 60 * 1000))) return fail("The API did not start within 10 minutes. Read the messages above for the reason.");

  const url = `http://localhost:${port}`;
  console.log(`
  ==========================================================
   GhurboDesh is running at  ${url}

   Demo guide:  ${url}/demo
   API:         ${url}/api
   Sign in:     pick a demo account on the login page
                (all use the password demo1234)

   Your data is saved and kept for next time.
   Keep this window open. Press Ctrl+C here to stop.
  ==========================================================
`);
  openBrowser(`${url}/demo`);
})().catch((err) => fail(err.message));
