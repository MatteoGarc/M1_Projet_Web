import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createApp } from "../../src/app.js";

test("default upload directory is resolved only when creating the application", (t) => {
  const mkdir = t.mock.method(fs, "mkdirSync", () => undefined);
  const app = createApp();
  assert.equal(typeof app, "function");
  assert.deepEqual(mkdir.mock.calls[0].arguments, [path.resolve("data/uploads"), { recursive: true }]);
});

test("inaccessible upload directory is logged and aborts application creation", (t) => {
  const failure = Object.assign(new Error("simulated access denied"), { code: "EACCES" });
  t.mock.method(fs, "mkdirSync", () => { throw failure; });
  const log = t.mock.method(console, "error", () => undefined);
  assert.throws(() => createApp({ uploadsDir: "test-only-unwritten" }), (error) => error === failure);
  assert.equal(log.mock.callCount(), 1);
  assert.equal(log.mock.calls[0].arguments[1], failure);
});

test("UPLOADS_DIR remplace le dossier des uploads par défaut", (t) => {
  const mkdir = t.mock.method(fs, "mkdirSync", () => undefined);
  process.env.UPLOADS_DIR = "/srv/volume/uploads";
  try {
    createApp();
  } finally {
    delete process.env.UPLOADS_DIR;
  }
  assert.deepEqual(mkdir.mock.calls[0].arguments, [path.resolve("/srv/volume/uploads"), { recursive: true }]);
});

test("FRONTEND_DIR sans index.html empêche le démarrage, avec un log", (t) => {
  t.mock.method(fs, "mkdirSync", () => undefined);
  const log = t.mock.method(console, "error", () => undefined);
  assert.throws(
    () => createApp({ uploadsDir: "test-only-unwritten", frontendDir: "test-only-missing-build" }),
    /Build Angular introuvable/,
  );
  assert.equal(log.mock.callCount(), 1);
});
