import test from "node:test";
import assert from "node:assert/strict";
import { parsePagination } from "../../src/pagination.js";

test("pagination defaults and integer normalization produce safe offsets", () => {
  for (const [query, expected] of [
    [{}, { page: 1, limit: 5, skip: 0 }],
    [{ page: "2", limit: "3" }, { page: 2, limit: 3, skip: 3 }],
    [{ page: "-4", limit: "500" }, { page: 1, limit: 20, skip: 0 }],
    [{ page: "0", limit: "0" }, { page: 1, limit: 5, skip: 0 }],
    [{ page: "1", limit: "-2" }, { page: 1, limit: 1, skip: 0 }],
    [{ page: "9007199254740991", limit: "1" }, { page: Number.MAX_SAFE_INTEGER, limit: 1, skip: Number.MAX_SAFE_INTEGER - 1 }],
  ]) assert.deepEqual(parsePagination(query), expected);
});

for (const raw of ["1.5", "2.0", "Infinity", "-Infinity", "NaN", "text", "", " ", " 1", "1 ", "+1", "1e2", "0x10", "9007199254740992", "-9007199254740992", ["1", "2"], { value: "1" }, null]) {
  for (const parameter of ["page", "limit"]) {
    test(`pagination rejects ${parameter}=${JSON.stringify(raw)}`, () => {
      assert.equal(parsePagination({ [parameter]: raw }), null);
    });
  }
}

test("pagination rejects unsafe offsets and structured query keys", () => {
  assert.equal(parsePagination({ page: "9007199254740991", limit: "20" }), null);
  assert.equal(parsePagination({ "page[x]": "1" }), null);
  assert.equal(parsePagination({ "limit[]": "2" }), null);
  assert.deepEqual(parsePagination({ page: "002", limit: "003" }), { page: 2, limit: 3, skip: 3 });
});
