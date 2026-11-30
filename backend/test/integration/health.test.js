import test from "node:test";
import assert from "node:assert/strict";
import { apiSuite } from "../helpers/api.js";

const api = apiSuite({ database: false });
test("health is public and works without MongoDB", async () => {
  const response = await api.request("/api/health");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await response.json(), { status: "ok" });
});
