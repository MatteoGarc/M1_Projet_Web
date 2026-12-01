import test from "node:test";
import assert from "node:assert/strict";
import { User } from "../../src/models/User.js";

test("User normalizes fields, hashes the password and verifies it", async () => {
  const user = new User({ name: "  Alice  ", email: " ALICE@EXAMPLE.COM ", password: "Test1234!" });
  await user.validate();
  assert.equal(user.name, "Alice");
  assert.equal(user.email, "alice@example.com");
  assert.notEqual(user.passwordHash, "Test1234!");
  assert.match(user.passwordHash, /^\$2[aby]\$/);
  assert.equal(await user.verifyPassword("Test1234!"), true);
  assert.equal(await user.verifyPassword("wrong"), false);
  assert.deepEqual(Object.keys(user.toPublic()).sort(), ["id", "name", "email", "createdAt"].sort());
  assert.equal("password" in user.toObject(), false);
});

test("setPassword replaces the hash of an existing user without keeping the plain password", async () => {
  const user = new User({ name: "Alice", email: "alice@example.com", password: "Test1234!" });
  await user.validate();
  const previousHash = user.passwordHash;
  await user.setPassword("Nouveau-mot-de-passe");
  assert.notEqual(user.passwordHash, previousHash);
  assert.match(user.passwordHash, /^\$2[aby]\$/);
  assert.equal(await user.verifyPassword("Nouveau-mot-de-passe"), true);
  assert.equal(await user.verifyPassword("Test1234!"), false);
  assert.equal(JSON.stringify(user.toObject()).includes("Nouveau-mot-de-passe"), false);
});

for (const [label, fields, invalid] of [
  ["missing fields", {}, ["name", "email", "passwordHash"]],
  ["short name", { name: "A", email: "a@example.com", passwordHash: "hash" }, ["name"]],
  ["blank name", { name: "  ", email: "a@example.com", passwordHash: "hash" }, ["name"]],
]) {
  test(`User rejects ${label}`, async () => {
    await assert.rejects(new User(fields).validate(), (error) => {
      for (const field of invalid) assert.ok(error.errors[field]);
      return error.name === "ValidationError";
    });
  });
}
