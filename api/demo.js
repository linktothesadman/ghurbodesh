// Runs the API without installing MongoDB: starts a temporary database, loads the demo data and starts the server.
// The first run downloads MongoDB (about 100 MB). Data is lost when you stop it (Ctrl+C).   Run: npm run demo
require("dotenv").config();
const { spawn } = require("child_process");
const { MongoMemoryServer } = require("mongodb-memory-server");

(async () => {
  console.log("Starting a temporary MongoDB (the first time this downloads it, please wait)...");
  const mongo = await MongoMemoryServer.create();
  const env = { ...process.env, MONGO_URI: `${mongo.getUri()}ghurbodesh` };

  // run the seed without blocking this process, which keeps the database running
  const run = (file) => spawn(process.execPath, [file], { env, stdio: "inherit", cwd: __dirname });
  const seeded = await new Promise((resolve) => run("seed.js").on("exit", (code) => resolve(code === 0)));
  if (!seeded) {
    await mongo.stop();
    process.exit(1);
  }

  const server = run("server.js");
  const stop = async () => {
    server.kill();
    await mongo.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  server.on("exit", async (code) => {
    await mongo.stop();
    process.exit(code ?? 0);
  });
})().catch((err) => {
  console.error("Could not start the demo database:", err.message);
  process.exit(1);
});
