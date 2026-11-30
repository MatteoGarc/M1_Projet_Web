import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";
import { temporaryUploads, TEST_SECRET } from "../helpers/api.js";

test("server entry point starts from environment, serves HTTP and exits cleanly", { timeout: 180_000 }, async () => {
  const temporary = await temporaryUploads();
  let mongo, child, exit;
  let stderr = "";
  try {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
    child = spawn(process.execPath, [fileURLToPath(new URL("../helpers/server-process.js", import.meta.url))], {
      cwd: temporary.directory, // Default data/uploads belongs to this temporary directory.
      env: { ...process.env, NODE_OPTIONS: "", NODE_ENV: "production", PORT: "0", MONGODB_URI: mongo.getUri("entry_test"), JWT_SECRET: TEST_SECRET },
      stdio: ["ignore", "pipe", "pipe", "ipc"],
    });
    child.stdout.resume();
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    exit = once(child, "exit");
    const ready = await Promise.race([
      once(child, "message", { signal: AbortSignal.timeout(30_000) }).then(([message]) => message),
      exit.then(([code]) => { throw new Error(`Server exited before readiness (${code}): ${stderr}`); }),
    ]);
    const base = `http://127.0.0.1:${ready.port}`;
    const health = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(5000) });
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "ok" });
    const login = await fetch(`${base}/api/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "demo@example.com", password: "Demo1234!" }), signal: AbortSignal.timeout(5000),
    });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).user.email, "demo@example.com");
    child.send("shutdown");
    const [code, signal] = await exit;
    assert.equal(code, 0, stderr);
    assert.equal(signal, null);
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await exit;
    }
    try { if (mongo) await mongo.stop(); }
    finally { await temporary.cleanup(); }
  }
});
