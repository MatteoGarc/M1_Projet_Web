import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import mongoose from "mongoose";
import express from "express";
import { Track } from "../../src/models/Track.js";
import { User } from "../../src/models/User.js";
import { apiSuite, bearer, TEST_SECRET } from "../helpers/api.js";

const api = apiSuite({ database: false });
const owner = new mongoose.Types.ObjectId();
const headers = bearer(owner);

test("audio transfer error after headers are sent is logged without sending a second error response", async (t) => {
  const failure = new Error("simulated interrupted audio transfer");
  const log = t.mock.method(console, "error", () => undefined);
  t.mock.method(Track, "findOne", () => ({ select: async () => ({ id: String(owner), storedName: "fixture.mp3", mimeType: "audio/mpeg" }) }));
  t.mock.method(express.response, "sendFile", function (_path, callback) {
    this.write("partial audio");
    assert.equal(this.headersSent, true);
    callback(failure);
    this.end();
  });
  const response = await api.request(`/api/tracks/${owner}/audio`, { headers });
  assert.equal(response.status, 200); // Status cannot change once streaming has started.
  assert.equal(await response.text(), "partial audio");
  assert.equal(log.mock.callCount(), 1);
  assert.equal(log.mock.calls[0].arguments[1], failure);
  assert.match(log.mock.calls[0].arguments[0], /Erreur d'envoi audio/);
});

test("MongoDB failure after upload removes the newly written file", async (t) => {
  t.mock.method(Track, "create", async () => { throw new Error("simulated database outage"); });
  const response = await api.upload(headers.Authorization.slice(7));
  assert.equal(response.status, 500);
  const text = await response.text();
  assert.equal(text.includes("simulated database outage"), false);
  assert.equal(text.includes(TEST_SECRET), false);
  assert.deepEqual(await fs.readdir(api.uploadsDir), []);
});

test("cleanup failure is logged and returns an error without masking the original error", async (t) => {
  const messages = [];
  t.mock.method(console, "error", (...args) => messages.push(args));
  t.mock.method(Track, "create", async () => { throw new Error("simulated database outage"); });
  const unlink = t.mock.method(fs, "unlink", async () => { throw Object.assign(new Error("simulated access denied"), { code: "EACCES" }); });
  const response = await api.upload(headers.Authorization.slice(7));
  assert.equal(response.status, 500);
  await response.text();
  assert.equal(unlink.mock.callCount(), 1);
  assert.equal((await fs.readdir(api.uploadsDir)).length, 1);
  assert.ok(messages.some((args) => args.some((arg) => arg?.code === "EACCES")));
  assert.ok(messages.some((args) => args.some((arg) => arg?.message === "simulated database outage")));
});

test("central middleware maps Mongoose validation and cast errors", async (t) => {
  for (const [error, expected] of [[new mongoose.Error.ValidationError(), 400], [new mongoose.Error.CastError("ObjectId", "bad", "_id"), 404]]) {
    const mock = t.mock.method(User, "findById", async () => { throw error; });
    const response = await api.request("/api/users/me", { headers });
    assert.equal(response.status, expected);
    assert.equal(typeof (await response.json()).message, "string");
    mock.mock.restore();
  }
});

test("unexpected database errors terminate every handler with 500 and no internal details", async (t) => {
  const fail = async () => { throw new Error("private database details"); };
  const query = { select() { return this; }, sort() { return this; }, skip() { return this; }, limit() { return this; }, lean: fail, then(resolve, reject) { return fail().then(resolve, reject); } };
  t.mock.method(User, "exists", fail);
  t.mock.method(User, "findOne", () => query);
  t.mock.method(User, "findById", fail);
  t.mock.method(User, "findByIdAndUpdate", fail);
  t.mock.method(Track, "find", () => query);
  t.mock.method(Track, "countDocuments", fail);
  t.mock.method(Track, "findOne", () => query);
  t.mock.method(Track, "findOneAndDelete", () => query);
  for (const [method, route, json] of [
    ["POST", "/api/auth/register", { name: "Alice", email: "a@example.com", password: "Test1234!" }],
    ["POST", "/api/auth/login", { email: "a@example.com", password: "Test1234!" }],
    ["GET", "/api/users/me"], ["PUT", "/api/users/me", { name: "Alice" }],
    ["GET", "/api/tracks"], ["GET", `/api/tracks/${owner}/audio`], ["DELETE", `/api/tracks/${owner}`],
  ]) {
    const response = await api.request(route, { method, headers, json });
    assert.equal(response.status, 500, `${method} ${route}`);
    const text = await response.text();
    assert.equal(text.includes("private database details"), false);
    assert.equal(text.includes(TEST_SECRET), false);
    assert.equal(text.includes(api.uploadsDir), false);
  }
});

test("malformed JSON yields 400 before business logic", async (t) => {
  const exists = t.mock.method(User, "exists", async () => { throw new Error("must not be called"); });
  const response = await api.request("/api/auth/register", { method: "POST", body: "{bad", headers: { "Content-Type": "application/json" } });
  assert.equal(response.status, 400);
  await response.text();
  assert.equal(exists.mock.callCount(), 0);
});
