import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import express from "express";
import mongoose from "mongoose";
import { User } from "../../src/models/User.js";
import { startServer } from "../../src/startup.js";

/** Fake only the external resources; exercise startup's sequencing and cleanup. */
function resources(t) {
  const calls = [];
  const server = new EventEmitter();
  server.listening = false;
  server.address = () => ({ port: 12345 });
  server.close = (callback) => { calls.push("close"); server.listening = false; callback(); };
  const connect = t.mock.method(mongoose, "connect", async () => { calls.push("connect"); });
  const disconnect = t.mock.method(mongoose, "disconnect", async () => { calls.push("disconnect"); });
  t.mock.method(User, "exists", async () => true);
  // No directory or socket is created by these configuration-focused unit tests.
  t.mock.method(fs, "mkdirSync", () => undefined);
  const listen = t.mock.method(express.application, "listen", () => {
    calls.push("listen"); server.listening = true;
    queueMicrotask(() => server.emit("listening"));
    return server;
  });
  return { server, calls, connect, disconnect, listen };
}

function environment(t, values) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
}

test("startup reads environment defaults before opening a server", async (t) => {
  environment(t, { MONGODB_URI: "mongodb://test-only/configuration", PORT: "4567" });
  const r = resources(t);
  assert.equal(await startServer(), r.server);
  assert.deepEqual(r.calls, ["connect", "listen"]);
  assert.equal(r.connect.mock.calls[0].arguments[0], "mongodb://test-only/configuration");
  assert.equal(r.listen.mock.calls[0].arguments[0], "4567");
  assert.equal(r.disconnect.mock.callCount(), 0);
});

test("missing PORT falls back to 3000 without binding a fixed port in the test", async (t) => {
  environment(t, { PORT: undefined });
  const r = resources(t);
  assert.equal(await startServer({ uri: "mongodb://test-only/configuration" }), r.server);
  assert.equal(r.listen.mock.calls[0].arguments[0], 3000);
});

test("errors emitted after listening are logged and retain the running server", async (t) => {
  const r = resources(t);
  const errorLog = t.mock.method(console, "error", () => undefined);
  await startServer({ uri: "mongodb://test-only/configuration", port: 0 });
  const error = new Error("simulated runtime HTTP error");
  r.server.emit("error", error);
  assert.deepEqual(errorLog.mock.calls[0].arguments, ["[startup] Erreur du serveur HTTP", error]);
  assert.equal(r.server.listening, true);
  assert.equal(r.disconnect.mock.callCount(), 0);
});

test("failure after binding closes HTTP before disconnecting and rethrows the original error", async (t) => {
  const r = resources(t);
  const failure = new Error("simulated readiness notification failure");
  t.mock.method(console, "log", (message) => {
    if (String(message).includes("API prête")) throw failure;
  });
  await assert.rejects(startServer({ uri: "mongodb://test-only/configuration", port: 0 }), (error) => error === failure);
  assert.deepEqual(r.calls, ["connect", "listen", "close", "disconnect"]);
  assert.equal(r.server.listening, false);
});
