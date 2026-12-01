import assert from "node:assert/strict";
import { crc32 } from "node:zlib";

/**
 * Lecteur ZIP minimal, réservé aux tests : il relit une archive produite par
 * `src/zip.js` en partant du répertoire central (comme les vrais outils de
 * décompression) et vérifie au passage la cohérence de toutes les structures.
 *
 * @param {Buffer} buffer
 * @returns {{ name: string, flags: number, method: number, crc: number, data: Buffer }[]}
 */
export function readZip(buffer) {
  const end = buffer.length - 22;
  assert.equal(buffer.readUInt32LE(end), 0x06054b50, "signature de fin du répertoire central");
  const count = buffer.readUInt16LE(end + 10);
  assert.equal(buffer.readUInt16LE(end + 8), count, "nombre d'entrées sur ce disque");
  const centralSize = buffer.readUInt32LE(end + 12);
  const centralOffset = buffer.readUInt32LE(end + 16);
  assert.equal(centralOffset + centralSize, end, "le répertoire central précède immédiatement la fin");

  const entries = [];
  let position = centralOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(buffer.readUInt32LE(position), 0x02014b50, `signature centrale de l'entrée ${i}`);
    const flags = buffer.readUInt16LE(position + 8);
    const method = buffer.readUInt16LE(position + 10);
    const crc = buffer.readUInt32LE(position + 16);
    const compressedSize = buffer.readUInt32LE(position + 20);
    const size = buffer.readUInt32LE(position + 24);
    const nameLength = buffer.readUInt16LE(position + 28);
    const extraLength = buffer.readUInt16LE(position + 30);
    const commentLength = buffer.readUInt16LE(position + 32);
    const localOffset = buffer.readUInt32LE(position + 42);
    const name = buffer.toString("utf8", position + 46, position + 46 + nameLength);

    assert.equal(buffer.readUInt32LE(localOffset), 0x04034b50, `signature locale de ${name}`);
    assert.equal(buffer.readUInt16LE(localOffset + 6), flags, `indicateurs identiques pour ${name}`);
    assert.equal(buffer.readUInt32LE(localOffset + 14), crc, `CRC local identique pour ${name}`);
    assert.equal(buffer.readUInt32LE(localOffset + 18), compressedSize, `taille locale identique pour ${name}`);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    assert.equal(buffer.toString("utf8", localOffset + 30, localOffset + 30 + localNameLength), name);

    const start = localOffset + 30 + localNameLength + localExtraLength;
    const data = buffer.subarray(start, start + compressedSize);
    assert.equal(data.length, size, `taille des données de ${name}`);
    assert.equal(crc32(data), crc, `CRC-32 des données de ${name}`);

    entries.push({ name, flags, method, crc, data });
    position += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}
