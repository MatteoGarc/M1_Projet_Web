import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { startServer } from "../../src/startup.js";
import { User } from "../../src/models/User.js";
import { temporaryUploads, TEST_SECRET } from "../helpers/api.js";

after(async () => mongoose.disconnect());

test("missing MongoDB URI prevents startup without creating an uploads folder", async () => {
  await assert.rejects(startServer({ uri: "", port: 0 }), /MONGODB_URI/);
  assert.equal(mongoose.connection.readyState, 0);
});

test("entry point exits nonzero when configuration is missing", async () => {
  const child = spawn(process.execPath, [fileURLToPath(new URL("../../src/server.js", import.meta.url))], {
    env: { ...process.env, MONGODB_URI: "", NODE_OPTIONS: "" }, stdio: ["ignore", "pipe", "pipe"],
  });
  let stderr = "";
  child.stderr.setEncoding("utf8"); child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.stdout.resume();
  const timeout = setTimeout(() => child.kill(), 10_000);
  const [code] = await once(child, "exit");
  clearTimeout(timeout);
  assert.equal(code, 1);
  assert.match(stderr, /MONGODB_URI/);
});

test("connection failure does not create the application or leave MongoDB connected", async () => {
  // Reserve an ephemeral local port with a TCP listener which never speaks MongoDB.
  const sockets = new Set();
  const sink = createServer((socket) => { sockets.add(socket); socket.on("close", () => sockets.delete(socket)); });
  sink.listen(0, "127.0.0.1"); await once(sink, "listening");
  try {
    await assert.rejects(startServer({
      uri: `mongodb://127.0.0.1:${sink.address().port}/test`, port: 0,
      connectionOptions: { serverSelectionTimeoutMS: 300, connectTimeoutMS: 300 },
    }), { name: "MongooseServerSelectionError" });
    assert.equal(mongoose.connection.readyState, 0);
  } finally {
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => sink.close(resolve));
  }
});

test("real startup creates the demo account once and is restartable", { timeout: 180_000 }, async () => {
  const uploads = await temporaryUploads();
  let mongo, server;
  try {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
    const options = { uri: mongo.getUri("startup_tests"), port: 0, appOptions: { uploadsDir: uploads.directory, jwtSecret: TEST_SECRET } };
    server = await startServer(options);
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`, { signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, 200); await response.json();
    const original = await User.findOne({ email: "demo@example.com" }).select("+passwordHash");
    assert.ok(original);
    assert.equal(await original.verifyPassword("Demo1234!"), true);
    await new Promise((resolve) => server.close(resolve)); server = undefined;
    await mongoose.disconnect();
    server = await startServer(options);
    assert.equal(await User.countDocuments({ email: "demo@example.com" }), 1);
    assert.equal((await User.findOne({ email: "demo@example.com" })).id, original.id);
  } finally {
    try { if (server) await new Promise((resolve) => server.close(resolve)); }
    finally {
      await mongoose.disconnect();
      try { if (mongo) await mongo.stop(); }
      finally { await uploads.cleanup(); }
    }
  }
});

test("demo initialization failure and occupied HTTP port both clean up the connection", { timeout: 180_000 }, async (t) => {
  const uploads = await temporaryUploads();
  let mongo, blocker, unexpectedServer;
  try {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
    const options = { uri: mongo.getUri("failure_tests"), port: 0, appOptions: { uploadsDir: uploads.directory, jwtSecret: TEST_SECRET } };
    const mock = t.mock.method(User, "exists", async () => { throw new Error("demo init failed"); });
    await assert.rejects(startServer(options), /demo init failed/);
    assert.equal(mongoose.connection.readyState, 0);
    mock.mock.restore();
    blocker = createServer(); blocker.listen(0); await once(blocker, "listening");
    await assert.rejects(async () => {
      unexpectedServer = await startServer({ ...options, port: blocker.address().port });
    }, { code: "EADDRINUSE" });
    assert.equal(mongoose.connection.readyState, 0);
  } finally {
    if (unexpectedServer) await new Promise((resolve) => unexpectedServer.close(resolve));
    if (blocker) await new Promise((resolve) => blocker.close(resolve));
    await mongoose.disconnect();
    try { if (mongo) await mongo.stop(); }
    finally { await uploads.cleanup(); }
  }
});
