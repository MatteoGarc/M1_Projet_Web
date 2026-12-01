import { createReadStream } from "node:fs";
import { crc32 } from "node:zlib";

/*
 * Écriture d'une archive ZIP en flux, sans dépendance externe.
 *
 * Format utilisé (spécification PKWARE APPNOTE) :
 *
 *   [en-tête local 1][données 1] … [en-tête local n][données n]
 *   [répertoire central : une entrée par fichier][fin du répertoire central]
 *
 * Les fichiers audio sont déjà compressés (MP3, OGG, M4A) : on les range
 * SANS compression (méthode 0, « stored »). Cela permet de connaître la
 * taille exacte de l'archive avant de l'envoyer (en-tête Content-Length,
 * donc barre de progression côté navigateur).
 *
 * Le CRC-32 de chaque fichier doit figurer dans son en-tête local, AVANT les
 * données. On lit donc chaque fichier deux fois : une première fois pour
 * calculer le CRC, une seconde pour l'envoyer. La seconde lecture profite du
 * cache disque du système. Cette approche évite les « data descriptors »,
 * mal gérés par certains outils de décompression.
 *
 * Limite : pas de ZIP64, donc 4 Gio et 65 535 fichiers au maximum.
 */

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_CENTRAL = 0x06054b50;
const LOCAL_HEADER_SIZE = 30;
const CENTRAL_HEADER_SIZE = 46;
const END_SIZE = 22;
/** Version 2.0 : nécessaire pour les dossiers et l'indicateur UTF-8. */
const VERSION = 20;
/** Bit 11 : les noms de fichiers sont encodés en UTF-8 (accents préservés). */
const UTF8_FLAG = 0x0800;

/** Taille maximale d'une archive sans ZIP64 (4 Gio - 1 octet). */
export const ZIP_MAX_SIZE = 0xffffffff;
/** Nombre maximal d'entrées sans ZIP64. */
export const ZIP_MAX_ENTRIES = 0xffff;

/** Erreur levée quand le client ferme la connexion pendant l'envoi. */
export class ZipAbortedError extends Error {
  constructor() {
    super("Connexion fermée par le client pendant l'export");
    this.name = "ZipAbortedError";
  }
}

/**
 * Taille exacte, en octets, de l'archive produite par `writeZip`.
 * @param {{ name: string, size: number }[]} entries
 */
export function zipSize(entries) {
  let total = END_SIZE;
  for (const entry of entries) {
    const nameLength = Buffer.byteLength(entry.name, "utf8");
    total += LOCAL_HEADER_SIZE + nameLength + entry.size + CENTRAL_HEADER_SIZE + nameLength;
  }
  return total;
}

/**
 * Date et heure au format MS-DOS (résolution de 2 secondes, années 1980 à 2107).
 * @param {Date} date
 */
export function dosDateTime(date) {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/**
 * Écrit l'archive dans `output` (ex. la réponse HTTP), en respectant la
 * contre-pression : on attend l'événement `drain` quand le tampon est plein,
 * pour ne jamais charger toute l'archive en mémoire.
 *
 * Chaque entrée fournit soit `data` (Buffer en mémoire, ex. un manifeste CSV),
 * soit `path` (fichier sur disque, lu en flux) et sa taille `size`.
 *
 * @param {import("node:stream").Writable} output
 * @param {{ name: string, date: Date, size: number, data?: Buffer, path?: string }[]} entries
 */
export async function writeZip(output, entries) {
  if (entries.length > ZIP_MAX_ENTRIES) throw new RangeError("Trop de fichiers pour une archive ZIP sans ZIP64");
  if (zipSize(entries) > ZIP_MAX_SIZE) throw new RangeError("Archive trop volumineuse pour un ZIP sans ZIP64");

  const central = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const checksum = entry.data ? crc32(entry.data) : await fileCrc(entry.path, entry.size);
    const { time, date } = dosDateTime(entry.date);

    const local = Buffer.alloc(LOCAL_HEADER_SIZE);
    local.writeUInt32LE(LOCAL_HEADER, 0);
    local.writeUInt16LE(VERSION, 4);
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(0, 8); // méthode 0 : sans compression
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(entry.size, 18); // taille compressée
    local.writeUInt32LE(entry.size, 22); // taille d'origine (identique)
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28); // pas de champ « extra »

    await write(output, local);
    await write(output, name);
    if (entry.data) {
      await write(output, entry.data);
    } else {
      for await (const chunk of createReadStream(entry.path)) await write(output, chunk);
    }

    const header = Buffer.alloc(CENTRAL_HEADER_SIZE);
    header.writeUInt32LE(CENTRAL_HEADER, 0);
    header.writeUInt16LE(VERSION, 4); // version utilisée pour créer
    header.writeUInt16LE(VERSION, 6); // version nécessaire pour extraire
    header.writeUInt16LE(UTF8_FLAG, 8);
    header.writeUInt16LE(0, 10);
    header.writeUInt16LE(time, 12);
    header.writeUInt16LE(date, 14);
    header.writeUInt32LE(checksum, 16);
    header.writeUInt32LE(entry.size, 20);
    header.writeUInt32LE(entry.size, 24);
    header.writeUInt16LE(name.length, 28);
    // 30 : extra, 32 : commentaire, 34 : disque, 36 : attributs internes,
    // 38 : attributs externes → tous à 0 (déjà mis à zéro par Buffer.alloc).
    header.writeUInt32LE(offset, 42);
    central.push(header, name);

    offset += LOCAL_HEADER_SIZE + name.length + entry.size;
  }

  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  for (const part of central) await write(output, part);

  const end = Buffer.alloc(END_SIZE);
  end.writeUInt32LE(END_OF_CENTRAL, 0);
  end.writeUInt16LE(entries.length, 8); // entrées sur ce disque
  end.writeUInt16LE(entries.length, 10); // entrées au total
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16); // début du répertoire central
  await write(output, end);
}

/**
 * CRC-32 d'un fichier, calculé en flux. Vérifie au passage que sa taille n'a
 * pas changé depuis le calcul de la taille de l'archive : sinon l'archive
 * serait corrompue et l'en-tête Content-Length faux.
 */
async function fileCrc(path, expectedSize) {
  let checksum = 0;
  let size = 0;
  for await (const chunk of createReadStream(path)) {
    checksum = crc32(chunk, checksum);
    size += chunk.length;
  }
  if (size !== expectedSize) {
    throw new Error(`Taille modifiée pendant l'export : ${size} octets au lieu de ${expectedSize}`);
  }
  return checksum;
}

/** Écrit un morceau ; attend `drain` si le tampon est plein. */
function write(output, chunk) {
  if (output.destroyed || output.writableEnded) return Promise.reject(new ZipAbortedError());
  if (output.write(chunk)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      output.off("drain", onDrain);
      output.off("close", onClose);
      output.off("error", onClose);
    };
    const onDrain = () => {
      cleanup();
      resolve();
    };
    const onClose = () => {
      cleanup();
      reject(new ZipAbortedError());
    };
    output.on("drain", onDrain);
    output.on("close", onClose);
    output.on("error", onClose);
  });
}
