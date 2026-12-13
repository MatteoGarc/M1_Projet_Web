import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Track } from "../../src/models/Track.js";
import { apiSuite, AUDIO, assertPublicTrack } from "../helpers/api.js";

const api = apiSuite();
for (const [mime, extension] of [["audio/mpeg", "mp3"], ["audio/wav", "wav"], ["audio/x-wav", "wav"], ["audio/ogg", "ogg"], ["audio/mp4", "m4a"], ["audio/x-m4a", "m4a"]]) {
  test(`upload persists ${mime} bytes and metadata`, async () => {
    const alice = await api.register();
    const response = await api.upload(alice.token, { title: "Blues", mime, filename: `SONG.${extension.toUpperCase()}`, extra: { ownerId: "attacker", storedName: "override" } });
    assert.equal(response.status, 201);
    const track = await response.json();
    assertPublicTrack(track);
    assert.equal(track.title, "Blues"); assert.equal(track.ownerId, alice.user.id);
    assert.equal(track.mimeType, mime); assert.equal(track.size, AUDIO.length);
    const stored = await Track.findById(track.id).select("+storedName");
    assert.match(stored.storedName, new RegExp(`^[0-9a-f-]{36}\\.${extension}$`));
    assert.deepEqual(await readFile(path.join(api.uploadsDir, stored.storedName)), AUDIO);
    assert.equal((await readdir(api.uploadsDir)).length, 1);
  });
}

test("missing or empty title falls back to original filename; generated filenames do not collide", async () => {
  const alice = await api.register();
  for (const title of [undefined, ""]) {
    const response = await api.upload(alice.token, { title, filename: "original.mp3" });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).title, "original.mp3");
  }
  const files = await readdir(api.uploadsDir);
  assert.equal(files.length, 2); assert.notEqual(files[0], files[1]);
});

test("invalid multipart fields, missing audio, MIME and multiple files leave no documents or files", async () => {
  const alice = await api.register();
  const multiple = new FormData();
  multiple.append("audio", new Blob([AUDIO], { type: "audio/mpeg" }), "first.mp3");
  multiple.append("audio", new Blob([AUDIO], { type: "audio/mpeg" }), "second.mp3");
  const noFile = new FormData(); noFile.append("title", "Missing");
  for (const action of [
    () => api.upload(alice.token, { field: "wrong" }),
    () => api.upload(alice.token, { mime: "text/plain", filename: "notes.txt" }),
    () => api.request("/api/tracks", { method: "POST", token: alice.token, body: multiple }),
    () => api.request("/api/tracks", { method: "POST", token: alice.token, body: noFile }),
  ]) {
    const response = await action();
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).message, "string");
    assert.equal(await Track.countDocuments(), 0);
    assert.deepEqual(await readdir(api.uploadsDir), []);
  }
});

for (const offset of [-1, 0, 1]) {
  test(`upload boundary 25 MiB ${offset >= 0 ? "+" : ""}${offset} byte`, async () => {
    const alice = await api.register();
    const size = 25 * 1024 * 1024 + offset;
    const response = await api.upload(alice.token, { bytes: Buffer.alloc(size, 7) });
    assert.equal(response.status, offset <= 0 ? 201 : 400);
    if (offset <= 0) {
      const track = await response.json();
      assert.equal(track.size, size);
      const stored = await Track.findById(track.id).select("+storedName");
      const bytes = await readFile(path.join(api.uploadsDir, stored.storedName));
      assert.equal(bytes.length, size); assert.equal(bytes[0], 7); assert.equal(bytes.at(-1), 7);
    } else {
      assert.deepEqual(await response.json(), { message: "File too large" });
      assert.equal(await Track.countDocuments(), 0);
      assert.deepEqual(await readdir(api.uploadsDir), []);
    }
  });
}
