import test from "node:test";
import assert from "node:assert/strict";
import { User } from "../../src/models/User.js";
import { apiSuite, PASSWORD, assertPublicUser } from "../helpers/api.js";

const api = apiSuite();

test("profile reads the JWT identity and updates only its name", async () => {
  const alice = await api.register();
  const bob = await api.register("Bob");
  const original = await User.findById(alice.user.id).select("+passwordHash");
  let response = await api.request("/api/users/me", { token: alice.token });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), alice.user);
  response = await api.request("/api/users/me", { method: "PUT", token: alice.token, json: {
    name: "  Alicia  ", email: "changed@example.com", password: "Changed123!", passwordHash: "bad", role: "admin", id: bob.user.id, _id: bob.user.id,
  } });
  assert.equal(response.status, 200);
  const body = await response.json();
  assertPublicUser(body);
  assert.equal(body.name, "Alicia");
  assert.equal(body.email, alice.user.email);
  assert.equal(body.id, alice.user.id);
  const stored = await User.findById(alice.user.id).select("+passwordHash");
  assert.equal(stored.passwordHash, original.passwordHash);
  assert.equal(await stored.verifyPassword(PASSWORD), true);
  assert.equal(stored.toObject().role, undefined);
  assert.equal((await User.findById(bob.user.id)).name, "Bob");
});

for (const name of ["A", "", "   "]) {
  test(`profile rejects invalid name ${JSON.stringify(name)}`, async () => {
    const alice = await api.register();
    const response = await api.request("/api/users/me", { method: "PUT", token: alice.token, json: { name } });
    assert.equal(response.status, 400);
    assert.equal((await User.findById(alice.user.id)).name, "Alice");
  });
}

test("missing name is currently a no-op (characterization, not a contractual validation rule)", async () => {
  const alice = await api.register();
  const response = await api.request("/api/users/me", { method: "PUT", token: alice.token, json: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), alice.user);
});

test("deleted user gets 404 for both profile methods", async () => {
  const alice = await api.register();
  await User.deleteOne({ _id: alice.user.id });
  for (const method of ["GET", "PUT"]) {
    const response = await api.request("/api/users/me", { method, token: alice.token, ...(method === "PUT" ? { json: { name: "Alicia" } } : {}) });
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { message: "Utilisateur inconnu" });
  }
});
