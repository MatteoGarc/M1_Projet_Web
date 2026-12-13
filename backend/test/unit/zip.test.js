import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Writable } from "node:stream";
import { dosDateTime, writeZip, zipSize, ZipAbortedError } from "../../src/zip.js";
import { readZip } from "../helpers/zip-reader.js";

/** Flux de sortie qui accumule les octets, avec un petit tampon pour exercer `drain`. */
function collector() {
  const chunks = [];
  const output = new Writable({
    highWaterMark: 16,
    write(chunk, _encoding, callback) {
      chunks.push(Buffer.from(chunk));
      setImmediate(callback);
    },
  });
  return { output, bytes: () => Buffer.concat(chunks) };
}

test("writeZip produces a valid stored archive whose size matches zipSize, with UTF-8 names", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "gpc-zip-"));
  try {
    const audio = Buffer.alloc(70_000, 3);
    const file = path.join(directory, "track.mp3");
    await writeFile(file, audio);
    const manifest = Buffer.from("fichier;titre\r\n", "utf8");
    const entries = [
      { name: "pistes/Mélodie d’été.mp3", date: new Date(2026, 11, 1, 14, 30, 10), size: audio.length, path: file },
      { name: "bibliotheque.csv", date: new Date(2026, 11, 1), size: manifest.length, data: manifest },
    ];
    const { output, bytes } = collector();
    await writeZip(output, entries);
    await new Promise((resolve) => output.end(resolve));

    const archive = bytes();
    assert.equal(archive.length, zipSize(entries));
    const read = readZip(archive);
    assert.deepEqual(read.map((entry) => entry.name), ["pistes/Mélodie d’été.mp3", "bibliotheque.csv"]);
    for (const entry of read) {
      assert.equal(entry.method, 0, "sans compression");
      assert.equal(entry.flags & 0x0800, 0x0800, "noms en UTF-8");
    }
    assert.deepEqual(read[0].data, audio);
    assert.deepEqual(read[1].data, manifest);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("an empty archive only contains the end of central directory record", async () => {
  const { output, bytes } = collector();
  await writeZip(output, []);
  await new Promise((resolve) => output.end(resolve));
  assert.equal(bytes().length, 22);
  assert.deepEqual(readZip(bytes()), []);
});

test("dosDateTime encodes local date and time with a two-second resolution and clamps the year", () => {
  const { date, time } = dosDateTime(new Date(2026, 11, 1, 14, 30, 11));
  assert.equal(date, ((2026 - 1980) << 9) | (12 << 5) | 1);
  assert.equal(time, (14 << 11) | (30 << 5) | 5);
  assert.equal(dosDateTime(new Date(1970, 0, 1)).date >> 9, 0, "année minimale 1980");
});

test("writeZip refuses a file whose size changed since the archive was planned", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "gpc-zip-"));
  try {
    const file = path.join(directory, "track.mp3");
    await writeFile(file, Buffer.alloc(10));
    const { output } = collector();
    await assert.rejects(
      writeZip(output, [{ name: "a.mp3", date: new Date(), size: 99, path: file }]),
      /Taille modifiée pendant l'export/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("writeZip stops with ZipAbortedError when the client closes the connection", async () => {
  // Ce flux n'accepte jamais rien : l'écriture attend `drain`, puis le client « ferme ».
  const output = new Writable({ highWaterMark: 1, write() {} });
  const data = Buffer.alloc(1024, 1);
  const pending = writeZip(output, [{ name: "a.bin", date: new Date(), size: data.length, data }]);
  setImmediate(() => output.destroy());
  await assert.rejects(pending, ZipAbortedError);
});
