import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Track } from "../../src/models/Track.js";
import { apiSuite, bearer } from "../helpers/api.js";

const api = apiSuite({ database: false });
const headers = bearer(new mongoose.Types.ObjectId());
for (const query of [
  "page=1.5&limit=2.5", "page=Infinity", "limit=Infinity", "page=-Infinity", "limit=-Infinity",
  "page=NaN", "limit=NaN", "page=text&limit=text", "page=", "limit=", "page=%20", "limit=1e2",
  "page=0x10", "limit=2.0", "page=1&page=2", "limit=5&limit=10",
  "page[x]=1", "limit[x]=5", "page=9007199254740992", "limit=9007199254740992",
  "page=9007199254740991&limit=20",
]) {
  test(`GET tracks rejects ${query} before querying MongoDB`, async (t) => {
    const find = t.mock.method(Track, "find", () => { throw new Error("Unexpected database access"); });
    const count = t.mock.method(Track, "countDocuments", () => { throw new Error("Unexpected database access"); });
    const response = await api.request(`/api/tracks?${query}`, { headers });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { message: "Paramètres de pagination invalides" });
    assert.equal(find.mock.callCount(), 0);
    assert.equal(count.mock.callCount(), 0);
  });
}

test("pagination validation remains behind JWT authentication", async () => {
  const response = await api.request("/api/tracks?page=Infinity");
  assert.equal(response.status, 401);
  await response.json();
});
