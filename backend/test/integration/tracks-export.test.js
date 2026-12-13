import test from "node:test";
import assert from "node:assert/strict";
import { unlink } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { Track } from "../../src/models/Track.js";
import { apiSuite } from "../helpers/api.js";
import { readZip } from "../helpers/zip-reader.js";

const api = apiSuite();

/** Contenus distincts pour vérifier que chaque fichier de l'archive est le bon. */
const bytes = (label) => Buffer.from(`audio fixture ${label} `.repeat(50));

async function exportArchive(token, query = "") {
  const response = await api.request(`/api/tracks/export${query}`, { token });
  const body = Buffer.from(await response.arrayBuffer());
  return { response, body };
}

const csvRows = (entries) => {
  const csv = entries.find((entry) => entry.name === "bibliotheque.csv").data.toString("utf8");
  assert.equal(csv.charCodeAt(0), 0xfeff, "BOM UTF-8 pour les tableurs");
  return csv.slice(1).trimEnd().split("\r\n");
};

test("export requires authentication", async () => {
  const response = await api.request("/api/tracks/export");
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Authentification requise" });
});

test("an empty library returns 404 instead of an empty archive", async () => {
  const alice = await api.register();
  const { response, body } = await exportArchive(alice.token);
  assert.equal(response.status, 404);
  assert.deepEqual(JSON.parse(body.toString("utf8")), { message: "Aucune piste à exporter" });
});

test("whole library: valid ZIP with original bytes, unique safe names, manifest, and only the owner's tracks", async () => {
  const alice = await api.register();
  const bob = await api.register("Bob");
  await api.upload(alice.token, { title: "Blues en La", filename: "blues.mp3", bytes: bytes("blues") });
  await api.upload(alice.token, { title: "AC/DC: Live?", mime: "audio/wav", filename: "acdc.wav", bytes: bytes("acdc") });
  await api.upload(alice.token, { title: "Blues en La", mime: "audio/ogg", filename: "blues.ogg", bytes: bytes("blues-ogg") });
  await api.upload(alice.token, { title: "blues en la", filename: "again.mp3", bytes: bytes("again") });
  await api.upload(bob.token, { title: "Piste de Bob", bytes: bytes("bob") });

  const { response, body } = await exportArchive(alice.token);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/zip");
  assert.equal(Number(response.headers.get("content-length")), body.length);
  assert.match(response.headers.get("content-disposition"), /^attachment; filename="guitar-practice-cloud-\d{4}-\d{2}-\d{2}\.zip"$/);
  assert.equal(response.headers.get("x-exported-tracks"), "4");
  assert.equal(response.headers.get("x-missing-tracks"), "0");
  assert.equal(response.headers.get("cache-control"), "no-store");

  const entries = readZip(body);
  // Ordre : de la plus récente à la plus ancienne, comme la bibliothèque.
  assert.deepEqual(entries.map((entry) => entry.name), [
    "pistes/blues en la.mp3",
    "pistes/Blues en La.ogg",
    "pistes/AC DC Live.wav",
    "pistes/Blues en La (2).mp3",
    "bibliotheque.csv",
  ]);
  assert.deepEqual(entries[0].data, bytes("again"));
  assert.deepEqual(entries[1].data, bytes("blues-ogg"));
  assert.deepEqual(entries[2].data, bytes("acdc"));
  assert.deepEqual(entries[3].data, bytes("blues"));
  assert.equal(body.includes(Buffer.from("Piste de Bob")), false, "aucune donnée de Bob");

  const rows = csvRows(entries);
  assert.equal(rows[0], "fichier;titre;nom_d_origine;format;taille_octets;ajoutee_le;statut");
  assert.equal(rows.length, 5);
  assert.match(rows[3], /^pistes\/AC DC Live\.wav;AC\/DC: Live\?;acdc\.wav;WAV;\d+;\d{4}-\d{2}-\d{2}T[\d:.]+Z;exporté$/);
});

test("selection: only the requested tracks of the owner; foreign or unknown IDs are ignored", async () => {
  const alice = await api.register();
  const bob = await api.register("Bob");
  const first = await (await api.upload(alice.token, { title: "Première", bytes: bytes("1") })).json();
  await api.upload(alice.token, { title: "Deuxième", bytes: bytes("2") });
  const third = await (await api.upload(alice.token, { title: "Troisième", bytes: bytes("3") })).json();
  const foreign = await (await api.upload(bob.token, { title: "Secrète", bytes: bytes("bob") })).json();
  const unknown = new mongoose.Types.ObjectId();

  const { response, body } = await exportArchive(alice.token, `?ids=${first.id},${third.id},${foreign.id},${unknown}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-exported-tracks"), "2");
  assert.deepEqual(readZip(body).map((entry) => entry.name), ["pistes/Troisième.mp3", "pistes/Première.mp3", "bibliotheque.csv"]);

  const onlyForeign = await exportArchive(alice.token, `?ids=${foreign.id}`);
  assert.equal(onlyForeign.response.status, 404, "la piste d'un autre compte n'est jamais exportée");
});

test("invalid selections return 400 before any export", async () => {
  const alice = await api.register();
  await api.upload(alice.token);
  const id = new mongoose.Types.ObjectId();
  for (const query of ["?ids=", "?ids=abc", `?ids=${id},`, `?ids=${id}&ids=${id}`, `?ids[]=${id}`]) {
    const { response, body } = await exportArchive(alice.token, query);
    assert.equal(response.status, 400, query);
    assert.deepEqual(JSON.parse(body.toString("utf8")), { message: "Sélection de pistes invalide" });
  }
});

test("a file missing on disk is skipped and reported in the manifest and headers", async () => {
  const alice = await api.register();
  await api.upload(alice.token, { title: "Présente", bytes: bytes("ok") });
  const lost = await (await api.upload(alice.token, { title: "Perdue", bytes: bytes("lost") })).json();
  const stored = await Track.findById(lost.id).select("+storedName");
  await unlink(path.join(api.uploadsDir, stored.storedName));

  const { response, body } = await exportArchive(alice.token);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-exported-tracks"), "1");
  assert.equal(response.headers.get("x-missing-tracks"), "1");
  const entries = readZip(body);
  assert.deepEqual(entries.map((entry) => entry.name), ["pistes/Présente.mp3", "bibliotheque.csv"]);
  const rows = csvRows(entries);
  assert.match(rows.at(-1), /^;Perdue;song\.mp3;MP3;\d+;.+;fichier introuvable sur le serveur$/);
});
