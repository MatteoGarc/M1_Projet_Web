import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../../src/models/User.js";
import { apiSuite, PASSWORD, TEST_SECRET, bearer, assertPublicUser } from "../helpers/api.js";

const api = apiSuite();

test("registration without a request body returns validation error before database access", async (t) => {
  const exists = t.mock.method(User, "exists", () => { throw new Error("Unexpected database access"); });
  const response = await api.request("/api/auth/register", { method: "POST" });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: "Nom, email et mot de passe de 8 caractères requis" });
  assert.equal(exists.mock.callCount(), 0);
  assert.equal(await User.countDocuments(), 0);
});

function checkSession(session) {
  assertPublicUser(session.user);
  const payload = jwt.verify(session.token, TEST_SECRET);
  assert.equal(payload.sub, session.user.id);
  assert.equal(payload.email, session.user.email);
  assert.equal(payload.exp - payload.iat, 7200);
  assert.deepEqual(Object.keys(payload).sort(), ["sub", "email", "iat", "exp"].sort());
}

test("registration persists a hash and login accepts normalized email", async () => {
  const registered = await api.register("Alice", "ALICE@EXAMPLE.COM");
  checkSession(registered);
  const stored = await User.collection.findOne({ email: "alice@example.com" });
  assert.equal(await User.countDocuments(), 1);
  assert.equal("password" in stored, false);
  assert.equal("_plainPassword" in stored, false);
  assert.notEqual(stored.passwordHash, PASSWORD);
  assert.equal((await User.findById(stored._id)).passwordHash, undefined);
  const response = await api.request("/api/auth/login", { method: "POST", json: { email: "ALICE@EXAMPLE.COM", password: PASSWORD } });
  assert.equal(response.status, 200);
  const loggedIn = await response.json();
  checkSession(loggedIn);
  assert.equal(loggedIn.user.id, registered.user.id);
});

for (const [label, fields] of [
  ["missing name", { email: "a@example.com", password: PASSWORD }],
  ["missing email", { name: "Alice", password: PASSWORD }],
  ["missing password", { name: "Alice", email: "a@example.com" }],
  ["seven-character password", { name: "Alice", email: "a@example.com", password: "1234567" }],
  ["one-character name", { name: "A", email: "a@example.com", password: PASSWORD }],
]) {
  test(`registration rejects ${label} without persisting a user`, async () => {
    const response = await api.request("/api/auth/register", { method: "POST", json: fields });
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).message, "string");
    assert.equal(await User.countDocuments(), 0);
  });
}

test("eight-character password accepted; duplicate email gets 409 and unique index also protects persistence", async () => {
  const fields = { name: "Alice", email: "alice@example.com", password: "12345678" };
  assert.equal((await api.request("/api/auth/register", { method: "POST", json: fields })).status, 201);
  const duplicate = await api.request("/api/auth/register", { method: "POST", json: { ...fields, email: "ALICE@EXAMPLE.COM" } });
  assert.equal(duplicate.status, 409);
  assert.deepEqual(await duplicate.json(), { message: "Email déjà utilisé" });
  assert.equal(await User.countDocuments(), 1);
  await assert.rejects(User.create(fields), { code: 11000 });
});

test("login rejects unknown users, wrong passwords and missing fields consistently", async () => {
  await api.register();
  for (const json of [
    { email: "nobody@example.com", password: PASSWORD },
    { email: "alice@example.com", password: "wrong" },
    { email: "alice@example.com" }, { password: PASSWORD }, {},
  ]) {
    const response = await api.request("/api/auth/login", { method: "POST", json });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { message: "Identifiants incorrects" });
  }
  assert.equal(await User.countDocuments(), 1);
});

test("all private routes reject every invalid authentication before accessing business data", async (t) => {
  const id = new mongoose.Types.ObjectId();
  const routes = [["GET", "/api/users/me"], ["PUT", "/api/users/me"], ["GET", "/api/tracks"], ["POST", "/api/tracks"], ["GET", `/api/tracks/${id}/audio`], ["DELETE", `/api/tracks/${id}`]];
  const headers = [{}, { Authorization: "Basic invalid" }, { Authorization: "Bearer malformed" }, bearer(id, { expiresIn: -1 }), bearer(id, { expiresIn: "2h" }, "wrong-signature")];
  // A rejected request must not reach Mongoose, even if the database is available.
  const methods = [t.mock.method(User, "findById"), t.mock.method(User, "findByIdAndUpdate")];
  const { Track } = await import("../../src/models/Track.js");
  for (const method of ["find", "countDocuments", "create", "findOne", "findOneAndDelete"]) methods.push(t.mock.method(Track, method));
  for (const [method, route] of routes) {
    for (const header of headers) {
      const response = await api.request(route, { method, headers: header });
      assert.equal(response.status, 401, `${method} ${route}`);
      assert.equal(typeof (await response.json()).message, "string");
    }
  }
  for (const method of methods) assert.equal(method.mock.callCount(), 0);
});
