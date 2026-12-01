import test from "node:test";
import assert from "node:assert/strict";
import {
  archiveName,
  extensionFor,
  manifestCsv,
  MAX_EXPORT_IDS,
  parseTrackIds,
  safeFileName,
  uniqueNames,
} from "../../src/export.js";

const ID = "6750a1b2c3d4e5f6a7b8c9d0";

test("parseTrackIds: absent means the whole library, valid lists are deduplicated", () => {
  assert.equal(parseTrackIds({}), undefined);
  assert.equal(parseTrackIds({ page: "1" }), undefined);
  assert.deepEqual(parseTrackIds({ ids: `${ID}, ${ID.toUpperCase()},6750a1b2c3d4e5f6a7b8c9d1` }), [ID, "6750a1b2c3d4e5f6a7b8c9d1"]);
});

test("parseTrackIds rejects empty, malformed, repeated, structured and oversized selections", () => {
  for (const raw of ["", ",", "abc", `${ID},`, `${ID};${ID}`, ["a", "b"], { 0: ID }]) {
    assert.equal(parseTrackIds({ ids: raw }), null, JSON.stringify(raw));
  }
  assert.equal(parseTrackIds({ "ids[]": ID }), null, "clé structurée de l'analyseur d'Express 5");
  const ids = (count) => Array.from({ length: count }, (_, i) => i.toString(16).padStart(24, "0")).join(",");
  assert.equal(parseTrackIds({ ids: ids(MAX_EXPORT_IDS) }).length, MAX_EXPORT_IDS);
  assert.equal(parseTrackIds({ ids: ids(MAX_EXPORT_IDS + 1) }), null);
});

test("safeFileName keeps accents, removes forbidden characters and avoids reserved names", () => {
  assert.equal(safeFileName("Mélodie d’été"), "Mélodie d’été");
  assert.equal(safeFileName('AC/DC: "Live" <2026>?*|'), "AC DC Live 2026");
  assert.equal(safeFileName("  Fin avec des points...  "), "Fin avec des points");
  assert.equal(safeFileName("CON"), "_CON");
  assert.equal(safeFileName("   "), "piste");
  assert.equal(safeFileName("\u0000\u001f"), "piste");
  assert.equal([...safeFileName("é".repeat(150))].length, 100);
});

test("uniqueNames numbers duplicates, ignoring case", () => {
  assert.deepEqual(
    uniqueNames([
      { base: "Blues", extension: ".mp3" },
      { base: "blues", extension: ".mp3" },
      { base: "Blues", extension: ".wav" },
      { base: "Blues", extension: ".mp3" },
    ]),
    ["Blues.mp3", "blues (2).mp3", "Blues.wav", "Blues (3).mp3"],
  );
});

test("extensionFor prefers the stored extension and falls back to the MIME type", () => {
  assert.equal(extensionFor({ storedName: "uuid.wav", mimeType: "audio/mpeg" }), ".wav");
  assert.equal(extensionFor({ storedName: "uuid", mimeType: "audio/x-m4a" }), ".m4a");
  assert.equal(extensionFor({ storedName: "uuid.bin", mimeType: "audio/ogg" }), ".ogg");
});

test("manifestCsv: UTF-8 BOM, semicolons, quoting and neutralised spreadsheet formulas", () => {
  const csv = manifestCsv([
    {
      file: "pistes/Blues.mp3",
      status: "exporté",
      track: { title: 'Blues; "live"', originalName: "=HYPERLINK(1)", storedName: "x.mp3", mimeType: "audio/mpeg", size: 42, createdAt: "2026-12-01T10:00:00.000Z" },
    },
  ]).toString("utf8");
  assert.equal(csv.charCodeAt(0), 0xfeff);
  const [header, row] = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(header, "fichier;titre;nom_d_origine;format;taille_octets;ajoutee_le;statut");
  assert.equal(row, `pistes/Blues.mp3;"Blues; ""live""";'=HYPERLINK(1);MP3;42;2026-12-01T10:00:00.000Z;exporté`);
});

test("archiveName uses the local date", () => {
  assert.equal(archiveName(new Date(2026, 0, 5)), "guitar-practice-cloud-2026-01-05.zip");
});
