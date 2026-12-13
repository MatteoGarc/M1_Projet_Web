import test from "node:test";
import assert from "node:assert/strict";
import { Track } from "../../src/models/Track.js";
import { apiSuite, assertPublicTrack } from "../helpers/api.js";

const api = apiSuite();

test("empty library has the complete Page shape and defaults", async () => {
  const alice = await api.register();
  const response = await api.request("/api/tracks", { token: alice.token });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { items: [], page: 1, limit: 5, total: 0, pages: 1 });
});

test("real pagination, date ordering, final and out-of-bounds pages exclude the other owner", async () => {
  const alice = await api.register();
  const bob = await api.register("Bob");
  await Track.insertMany(Array.from({ length: 7 }, (_, index) => ({
    ownerId: index === 6 ? bob.user.id : alice.user.id, title: `Track ${index}`,
    originalName: "song.mp3", storedName: `private-${index}.mp3`, mimeType: "audio/mpeg", size: 10,
    createdAt: new Date(Date.UTC(2026, 0, index + 1)),
  })));
  for (const [page, titles] of [[1, ["Track 5", "Track 4"]], [3, ["Track 1", "Track 0"]], [4, []]]) {
    const response = await api.request(`/api/tracks?page=${page}&limit=2`, { token: alice.token });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.page, page); assert.equal(body.total, 6); assert.equal(body.pages, 3); assert.equal(body.limit, 2);
    assert.deepEqual(body.items.map((track) => track.title), titles);
    body.items.forEach(assertPublicTrack);
  }
  const bobPage = await (await api.request("/api/tracks", { token: bob.token })).json();
  assert.equal(bobPage.total, 1);
  assert.equal(bobPage.items[0].title, "Track 6");
});

for (const [query, page, limit] of [["page=-4&limit=500", 1, 20], ["page=0&limit=0", 1, 5], ["page=1&limit=-2", 1, 1]]) {
  test(`pagination normalizes ${query}`, async () => {
    const alice = await api.register();
    const response = await api.request(`/api/tracks?${query}`, { token: alice.token });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { items: [], page, limit, total: 0, pages: 1 });
  });
}
