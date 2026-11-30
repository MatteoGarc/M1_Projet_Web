import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/app.js";
import { User } from "../../src/models/User.js";
import { Track } from "../../src/models/Track.js";

export const TEST_SECRET = "automated-tests-only-not-a-production-secret";
export const PASSWORD = "Test1234!";
export const AUDIO = Buffer.from("deterministic audio fixture 0123456789");
export const bearer = (id, options = { expiresIn: "2h" }, secret = TEST_SECRET) => ({
  Authorization: `Bearer ${jwt.sign({ sub: String(id), email: "test@example.com" }, secret, options)}`,
});

export async function temporaryUploads() {
  const directory = await mkdtemp(path.join(tmpdir(), "gpc-tests-"));
  return {
    directory,
    // Only remove the exact directory created here, never an environment-supplied path.
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
}

/** Register hooks synchronously; each test file runs in its own process. */
export function apiSuite({ database = true } = {}) {
  const api = {};
  let mongo, server, uploads;
  before(async () => {
    uploads = await temporaryUploads();
    api.uploadsDir = uploads.directory;
    if (database) {
      const { MongoMemoryServer } = await import("mongodb-memory-server");
      mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
      await mongoose.connect(mongo.getUri(), { dbName: "gpc_tests", serverSelectionTimeoutMS: 5000 });
      await Promise.all([User.init(), Track.init()]);
    }
    const app = createApp({ uploadsDir: api.uploadsDir, jwtSecret: TEST_SECRET });
    app.set("env", "production"); // Exercise the safe Express fallback, not development stack traces.
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
    api.base = `http://127.0.0.1:${server.address().port}`;
  }, { timeout: 180_000 });
  beforeEach(async () => {
    if (database) await Promise.all([User.deleteMany({}), Track.deleteMany({})]);
    if (uploads) {
      const { readdir } = await import("node:fs/promises");
      for (const entry of await readdir(uploads.directory)) {
        await rm(path.join(uploads.directory, entry), { force: true });
      }
    }
  });
  after(async () => {
    try {
      if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    } finally {
      try { if (database) await mongoose.disconnect(); }
      finally {
        try { if (mongo) await mongo.stop(); }
        finally { if (uploads) await uploads.cleanup(); }
      }
    }
  });
  api.request = (route, { method = "GET", token, json, body, headers = {} } = {}) => fetch(api.base + route, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : body,
    signal: AbortSignal.timeout(15_000),
  });
  api.register = async (name = "Alice", email = `${name.toLowerCase()}@example.com`) => {
    const response = await api.request("/api/auth/register", { method: "POST", json: { name, email, password: PASSWORD } });
    assert.equal(response.status, 201);
    return response.json();
  };
  api.upload = (token, { title, mime = "audio/mpeg", filename = "song.mp3", bytes = AUDIO, field = "audio", extra = {} } = {}) => {
    const form = new FormData();
    if (title !== undefined) form.append("title", title);
    for (const [key, value] of Object.entries(extra)) form.append(key, value);
    form.append(field, new Blob([bytes], { type: mime }), filename);
    return api.request("/api/tracks", { method: "POST", token, body: form });
  };
  return api;
}

export function assertPublicUser(user) {
  assert.deepEqual(Object.keys(user).sort(), ["id", "name", "email", "createdAt"].sort());
  assert.match(user.id, /^[a-f0-9]{24}$/);
}

export function assertPublicTrack(track) {
  assert.equal(typeof track.id, "string");
  for (const field of ["storedName", "_id", "password", "passwordHash"]) assert.equal(field in track, false, field);
}
