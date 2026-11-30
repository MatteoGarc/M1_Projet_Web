import test from "node:test";
import assert from "node:assert/strict";
import { unlink, readFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { Track } from "../../src/models/Track.js";
import { apiSuite, AUDIO } from "../helpers/api.js";

const api = apiSuite();

test("owner downloads exact audio bytes with MIME, length and partial Range support", async () => {
  const alice = await api.register();
  const uploaded = await (await api.upload(alice.token)).json();
  let response = await api.request(`/api/tracks/${uploaded.id}/audio`, { token: alice.token });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^audio\/mpeg/);
  assert.equal(Number(response.headers.get("content-length")), AUDIO.length);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), AUDIO);
  response = await api.request(`/api/tracks/${uploaded.id}/audio`, { token: alice.token, headers: { Range: "bytes=2-7" } });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), `bytes 2-7/${AUDIO.length}`);
  assert.equal(response.headers.get("content-length"), "6");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), AUDIO.subarray(2, 8));
  response = await api.request(`/api/tracks/${uploaded.id}/audio`, { token: alice.token, headers: { Range: "bytes=9999-" } });
  assert.equal(response.status, 416);
  assert.equal(response.headers.get("content-range"), `bytes */${AUDIO.length}`);
  await response.text();
});

test("audio rejects another owner and unknown or invalid IDs without changing the file", async () => {
  const alice = await api.register(); const bob = await api.register("Bob");
  const uploaded = await (await api.upload(alice.token)).json();
  const stored = await Track.findById(uploaded.id).select("+storedName");
  for (const [id, token] of [[uploaded.id, bob.token], [new mongoose.Types.ObjectId(), alice.token], ["not-an-id", alice.token]]) {
    const response = await api.request(`/api/tracks/${id}/audio`, { token });
    assert.equal(response.status, 404);
    const text = await response.text();
    assert.equal(text.includes(stored.storedName), false);
    assert.equal(text.includes(api.uploadsDir), false);
  }
  assert.equal(await Track.countDocuments(), 1);
  assert.deepEqual(await readFile(path.join(api.uploadsDir, stored.storedName)), AUDIO);
});

test("missing physical audio returns 404 without a server path", async () => {
  const alice = await api.register();
  const uploaded = await (await api.upload(alice.token)).json();
  const stored = await Track.findById(uploaded.id).select("+storedName");
  await unlink(path.join(api.uploadsDir, stored.storedName));
  const response = await api.request(`/api/tracks/${uploaded.id}/audio`, { token: alice.token });
  assert.equal(response.status, 404);
  const text = await response.text();
  assert.equal(text.includes(api.uploadsDir), false);
  assert.equal(text.includes(stored.storedName), false);
});
