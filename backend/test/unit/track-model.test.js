import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Track } from "../../src/models/Track.js";

const valid = () => ({ ownerId: new mongoose.Types.ObjectId(), title: "  Blues  ", originalName: "song.mp3", storedName: "internal.mp3", mimeType: "audio/mpeg", size: 42 });

test("Track validates metadata and exposes only public fields", async () => {
  const track = new Track(valid());
  await track.validate();
  assert.equal(track.title, "Blues");
  assert.equal(Track.schema.path("ownerId").options.ref, "User");
  assert.deepEqual(track.toPublic(), {
    id: track.id, ownerId: String(track.ownerId), title: "Blues", originalName: "song.mp3", mimeType: "audio/mpeg", size: 42, createdAt: undefined,
  });
});

for (const field of Object.keys(valid())) {
  test(`Track requires ${field}`, async () => {
    const fields = valid(); delete fields[field];
    await assert.rejects(new Track(fields).validate(), (error) => !!error.errors[field]);
  });
}
test("Track rejects negative size, blank title and invalid owner identifier", async () => {
  for (const fields of [{ size: -1 }, { title: " " }, { ownerId: "invalid" }]) {
    await assert.rejects(new Track({ ...valid(), ...fields }).validate());
  }
});
