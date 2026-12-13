import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { Track } from "../../src/models/Track.js";
import { apiSuite, AUDIO } from "../helpers/api.js";

const api = apiSuite();

test("only owner can delete: unauthorized attempts preserve data, success removes document and file", async () => {
  const alice = await api.register(); const bob = await api.register("Bob");
  const uploaded = await (await api.upload(alice.token)).json();
  const stored = await Track.findById(uploaded.id).select("+storedName");
  const file = path.join(api.uploadsDir, stored.storedName);
  let response = await api.request(`/api/tracks/${uploaded.id}`, { method: "DELETE", token: bob.token });
  assert.equal(response.status, 404);
  await response.json();
  assert.equal(await Track.countDocuments(), 1);
  assert.deepEqual(await readFile(file), AUDIO);
  response = await api.request(`/api/tracks/${uploaded.id}`, { method: "DELETE", token: alice.token });
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
  assert.equal(await Track.findById(uploaded.id), null);
  await assert.rejects(access(file), { code: "ENOENT" });
  response = await api.request(`/api/tracks/${uploaded.id}`, { method: "DELETE", token: alice.token });
  assert.equal(response.status, 404);
  await response.json();
});

test("unknown and invalid deletion IDs return 404", async () => {
  const alice = await api.register();
  for (const id of [new mongoose.Types.ObjectId(), "invalid"]) {
    const response = await api.request(`/api/tracks/${id}`, { method: "DELETE", token: alice.token });
    assert.equal(response.status, 404);
    assert.equal(typeof (await response.json()).message, "string");
  }
});

test("disk failure after metadata deletion reports the existing partial-deletion 500", async () => {
  const alice = await api.register();
  const uploaded = await (await api.upload(alice.token)).json();
  const stored = await Track.findById(uploaded.id).select("+storedName");
  await unlink(path.join(api.uploadsDir, stored.storedName));
  const response = await api.request(`/api/tracks/${uploaded.id}`, { method: "DELETE", token: alice.token });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: "Métadonnée supprimée, mais fichier audio non supprimé" });
  assert.equal(await Track.findById(uploaded.id), null);
});
