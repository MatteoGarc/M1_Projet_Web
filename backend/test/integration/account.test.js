import test from "node:test";
import assert from "node:assert/strict";
import { access, mkdir, readdir, rmdir, unlink } from "node:fs/promises";
import path from "node:path";
import { Track } from "../../src/models/Track.js";
import { User } from "../../src/models/User.js";
import { apiSuite, assertPublicUser, PASSWORD } from "../helpers/api.js";

const api = apiSuite();

const login = (email, password) => api.request("/api/auth/login", { method: "POST", json: { email, password } });

// ------------------------------------------------------------ Mot de passe

test("password change requires authentication", async () => {
  const response = await api.request("/api/users/me/password", { method: "PUT", json: { currentPassword: PASSWORD, newPassword: "Nouveau123!" } });
  assert.equal(response.status, 401);
  await response.json();
});

test("password change validates the new password, then the current one, without changing anything", async () => {
  const alice = await api.register();
  const before = (await User.findById(alice.user.id).select("+passwordHash")).passwordHash;
  for (const [json, status, message] of [
    [{ currentPassword: PASSWORD, newPassword: "court" }, 400, "Le nouveau mot de passe doit contenir au moins 8 caractères"],
    [{ currentPassword: PASSWORD }, 400, "Le nouveau mot de passe doit contenir au moins 8 caractères"],
    [{ newPassword: "Nouveau123!" }, 400, "Mot de passe requis"],
    [{ currentPassword: "mauvais-mot-de-passe", newPassword: "Nouveau123!" }, 403, "Mot de passe actuel incorrect"],
  ]) {
    const response = await api.request("/api/users/me/password", { method: "PUT", token: alice.token, json });
    assert.equal(response.status, status, JSON.stringify(json));
    assert.deepEqual(await response.json(), { message });
  }
  assert.equal((await User.findById(alice.user.id).select("+passwordHash")).passwordHash, before);
});

test("password change succeeds with 204: only the new password opens a session", async () => {
  const alice = await api.register();
  const response = await api.request("/api/users/me/password", {
    method: "PUT", token: alice.token, json: { currentPassword: PASSWORD, newPassword: "Nouveau123!" },
  });
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
  assert.equal((await login("alice@example.com", PASSWORD)).status, 401);
  assert.equal((await login("alice@example.com", "Nouveau123!")).status, 200);
});

// ------------------------------------------------------------ Email

test("email change rejects invalid formats, missing or wrong passwords and emails already in use", async () => {
  const alice = await api.register();
  await api.register("Bob");
  for (const [json, status, message] of [
    [{ email: "pas-un-email", password: PASSWORD }, 400, "Adresse email invalide"],
    [{ email: "a b@example.com", password: PASSWORD }, 400, "Adresse email invalide"],
    [{ password: PASSWORD }, 400, "Adresse email invalide"],
    [{ email: "alice2@example.com" }, 400, "Mot de passe requis"],
    [{ email: "alice2@example.com", password: "mauvais" }, 403, "Mot de passe incorrect"],
    [{ email: " BOB@example.com ", password: PASSWORD }, 409, "Email déjà utilisé"],
  ]) {
    const response = await api.request("/api/users/me/email", { method: "PUT", token: alice.token, json });
    assert.equal(response.status, status, JSON.stringify(json));
    assert.deepEqual(await response.json(), { message });
  }
  assert.equal((await User.findById(alice.user.id)).email, "alice@example.com");
});

test("email change normalises the address, returns a new session and moves the login", async () => {
  const alice = await api.register();
  const response = await api.request("/api/users/me/email", {
    method: "PUT", token: alice.token, json: { email: "  Alice.Nouvelle@Example.COM ", password: PASSWORD },
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(Object.keys(body).sort(), ["token", "user"]);
  assertPublicUser(body.user);
  assert.equal(body.user.email, "alice.nouvelle@example.com");

  const me = await api.request("/api/users/me", { token: body.token });
  assert.equal((await me.json()).email, "alice.nouvelle@example.com");
  assert.equal((await login("alice@example.com", PASSWORD)).status, 401);
  assert.equal((await login("alice.nouvelle@example.com", PASSWORD)).status, 200);
});

test("keeping the same email is accepted and changes nothing", async () => {
  const alice = await api.register();
  const response = await api.request("/api/users/me/email", { method: "PUT", token: alice.token, json: { email: "ALICE@example.com", password: PASSWORD } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.email, "alice@example.com");
});

// ------------------------------------------------------------ Suppression

test("account deletion requires the correct password and keeps everything otherwise", async () => {
  const alice = await api.register();
  await api.upload(alice.token);
  for (const [json, status, message] of [
    [undefined, 400, "Mot de passe requis"],
    [{}, 400, "Mot de passe requis"],
    [{ password: "mauvais" }, 403, "Mot de passe incorrect"],
  ]) {
    const response = await api.request("/api/users/me", { method: "DELETE", token: alice.token, json });
    assert.equal(response.status, status, JSON.stringify(json));
    assert.deepEqual(await response.json(), { message });
  }
  assert.equal(await User.countDocuments(), 1);
  assert.equal(await Track.countDocuments(), 1);
  assert.equal((await readdir(api.uploadsDir)).length, 1);
});

test("account deletion removes the user, their tracks and files, but nothing from other accounts", async () => {
  const alice = await api.register();
  const bob = await api.register("Bob");
  await api.upload(alice.token, { title: "A1" });
  await api.upload(alice.token, { title: "A2" });
  const bobTrack = await (await api.upload(bob.token, { title: "B1" })).json();
  const bobStored = await Track.findById(bobTrack.id).select("+storedName");

  const response = await api.request("/api/users/me", { method: "DELETE", token: alice.token, json: { password: PASSWORD } });
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");

  assert.equal(await User.findById(alice.user.id), null);
  assert.equal(await Track.countDocuments({ ownerId: alice.user.id }), 0);
  assert.deepEqual(await readdir(api.uploadsDir), [bobStored.storedName]);
  await access(path.join(api.uploadsDir, bobStored.storedName));

  // L'ancien token est encore signé, mais le compte n'existe plus.
  assert.equal((await api.request("/api/users/me", { token: alice.token })).status, 404);
  assert.equal((await login("alice@example.com", PASSWORD)).status, 401);
  // L'adresse est libérée : on peut se réinscrire.
  await api.register("Alice");
});

test("a file already missing does not block the deletion", async () => {
  const alice = await api.register();
  const uploaded = await (await api.upload(alice.token)).json();
  const stored = await Track.findById(uploaded.id).select("+storedName");
  await unlink(path.join(api.uploadsDir, stored.storedName));
  const response = await api.request("/api/users/me", { method: "DELETE", token: alice.token, json: { password: PASSWORD } });
  assert.equal(response.status, 204);
  assert.equal(await User.countDocuments(), 0);
});

test("a file that cannot be removed is reported with accountDeleted: true", async () => {
  const alice = await api.register();
  const uploaded = await (await api.upload(alice.token)).json();
  const stored = await Track.findById(uploaded.id).select("+storedName");
  const blocked = path.join(api.uploadsDir, stored.storedName);
  // Un dossier à la place du fichier : unlink() échoue (EPERM ou EISDIR, pas ENOENT).
  await unlink(blocked);
  await mkdir(blocked);
  try {
    const response = await api.request("/api/users/me", { method: "DELETE", token: alice.token, json: { password: PASSWORD } });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      message: "Compte supprimé, mais 1 fichier(s) audio n'ont pas pu être effacés du serveur",
      accountDeleted: true,
    });
    assert.equal(await User.countDocuments(), 0);
    assert.equal(await Track.countDocuments(), 0);
  } finally {
    await rmdir(blocked);
  }
});
