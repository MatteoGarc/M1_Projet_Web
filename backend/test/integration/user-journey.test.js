import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Track } from "../../src/models/Track.js";
import { apiSuite, PASSWORD, AUDIO } from "../helpers/api.js";

const api = apiSuite();
test("complete Alice/Bob journey: register, login, profile, upload, list, audio, authorization and deletion", async () => {
  const alice = await api.register(); const bob = await api.register("Bob");
  let response = await api.request("/api/auth/login", { method: "POST", json: { email: alice.user.email, password: PASSWORD } });
  assert.equal(response.status, 200);
  const { token } = await response.json();
  response = await api.request("/api/users/me", { token });
  assert.equal(response.status, 200); assert.equal((await response.json()).id, alice.user.id);
  response = await api.request("/api/users/me", { method: "PUT", token, json: { name: "Alicia" } });
  assert.equal(response.status, 200); assert.equal((await response.json()).name, "Alicia");
  response = await api.upload(token, { title: "Journey" });
  assert.equal(response.status, 201);
  const track = await response.json();
  const document = await Track.findById(track.id).select("+storedName");
  response = await api.request("/api/tracks", { token });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).items.map((item) => item.id), [track.id]);
  response = await api.request(`/api/tracks/${track.id}/audio`, { token });
  assert.equal(response.status, 200); assert.deepEqual(Buffer.from(await response.arrayBuffer()), AUDIO);
  response = await api.request("/api/tracks", { token: bob.token });
  assert.deepEqual((await response.json()).items, []);
  for (const [method, route] of [["GET", `/api/tracks/${track.id}/audio`], ["DELETE", `/api/tracks/${track.id}`]]) {
    response = await api.request(route, { method, token: bob.token });
    assert.equal(response.status, 404); await response.json();
  }
  assert.equal(await Track.countDocuments(), 1);
  assert.deepEqual(await readFile(path.join(api.uploadsDir, document.storedName)), AUDIO);
  response = await api.request(`/api/tracks/${track.id}`, { method: "DELETE", token });
  assert.equal(response.status, 204); assert.equal(await response.text(), "");
  assert.equal(await Track.countDocuments(), 0);
  assert.deepEqual(await readdir(api.uploadsDir), []);
  response = await api.request("/api/tracks", { token });
  const page = await response.json();
  assert.equal(page.total, 0); assert.deepEqual(page.items, []);
});
