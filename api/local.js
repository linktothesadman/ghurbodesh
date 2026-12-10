// Runs the API on a real MongoDB that keeps its data on disk.
//
//   npm run local          start (fills the database with demo data the first time only)
//   npm run local -- --reset   wipe the database and load the demo data again
//
// It uses the MongoDB in MONGO_URI (.env) when one is running there: a MongoDB installed on this computer or a
// MongoDB Atlas connection string. Otherwise it starts its own MongoDB server, stored in api/.data/db, so
// nothing has to be installed. Either way the data stays between restarts.
require("dotenv").config();
const fs = require("fs");
const net = require("net");
const path = require("path");
const { spawn } = require("child_process");
const mongoose = require("mongoose");

const DEFAULT_URI = "mongodb://127.0.0.1:27017/ghurbodesh";
const DATA_DIR = path.join(__dirname, ".data", "db");
const reset = process.argv.includes("--reset");
let mongod = null; // the MongoDB server we started, if any
let server = null;

const log = (msg) => console.log(`[database] ${msg}`);

async function reachable(uri) {
  const conn = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 2500 });
  try {
    await conn.asPromise();
    return conn;
  } catch {
    await conn.close().catch(() => {});
    return null;
  }
}

const portIsFree = (port) => new Promise((resolve) => {
  const srv = net.createServer().once("error", () => resolve(false)).once("listening", () => srv.close(() => resolve(true)));
  srv.listen(port, "127.0.0.1");
});

// Start MongoDB from the binary that mongodb-memory-server downloads (with real files on disk, not in memory)
async function startOwnMongo() {
  const { MongoBinary } = require("mongodb-memory-server");
  log("No MongoDB found at MONGO_URI, starting the built-in one (data in api/.data/db).");
  log("(Only the first time: downloading MongoDB, about 80 MB. Please wait.)");
  const binary = await MongoBinary.getPath();
  fs.mkdirSync(DATA_DIR, { recursive: true });

  let port = 27017;
  while (!(await portIsFree(port))) port += 1;
  mongod = spawn(binary, ["--dbpath", DATA_DIR, "--port", String(port), "--bind_ip", "127.0.0.1"], { stdio: ["ignore", "ignore", "pipe"] });
  mongod.stderr.on("data", (d) => process.stderr.write(d));
  mongod.on("exit", (code) => {
    if (!stopping) {
      console.error(`[database] MongoDB stopped unexpectedly (code ${code}). If another copy of the app is running, close it first.`);
      process.exit(1);
    }
  });

  const uri = `mongodb://127.0.0.1:${port}/ghurbodesh`;
  for (let i = 0; i < 60; i++) {
    const conn = await reachable(uri);
    if (conn) return { uri, conn };
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("MongoDB did not start. See the messages above.");
}

const runNode = (file, env) => spawn(process.execPath, [file], { cwd: __dirname, env: { ...process.env, ...env }, stdio: "inherit" });

let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (server && server.exitCode === null) server.kill();
  if (mongod && mongod.exitCode === null) {
    // ask MongoDB to shut down cleanly so its files are saved properly
    try {
      const conn = await mongoose.createConnection(mongodUri, { serverSelectionTimeoutMS: 2000 }).asPromise();
      await conn.db.admin().command({ shutdown: 1 }).catch(() => {}); // the connection drops as it shuts down
    } catch { mongod.kill(); }
  }
  setTimeout(() => process.exit(code), 500);
}
let mongodUri = null;
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

(async () => {
  let uri = process.env.MONGO_URI || DEFAULT_URI;
  let conn = await reachable(uri);
  if (conn) {
    log(`Using the MongoDB at ${uri.replace(/\/\/[^@]*@/, "//***@")}`);
  } else {
    ({ uri, conn } = await startOwnMongo());
    mongodUri = uri;
    log(`MongoDB running on ${uri}`);
  }

  const hasData = (await conn.db.collection("hotels").countDocuments()) > 0;
  await conn.close();
  if (reset || !hasData) {
    log(reset ? "Resetting: loading the demo data again..." : "Empty database: loading the demo data...");
    const ok = await new Promise((resolve) => runNode("seed.js", { MONGO_URI: uri }).on("exit", (code) => resolve(code === 0)));
    if (!ok) return stop(1);
  } else {
    log("Keeping the existing data (to start over: npm run reset).");
  }

  server = runNode("server.js", { MONGO_URI: uri });
  server.on("exit", (code) => { if (!stopping) stop(code ?? 1); });
})().catch((err) => {
  console.error(`[database] ${err.message}`);
  stop(1);
});
