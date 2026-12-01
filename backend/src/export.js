import path from "node:path";

/*
 * Préparation de l'export de la bibliothèque : noms des fichiers dans
 * l'archive, manifeste CSV et validation de la sélection de pistes.
 * Fonctions pures, testées dans test/unit/export.test.js.
 */

/** Nombre maximal de pistes dans une sélection `?ids=…`. */
export const MAX_EXPORT_IDS = 200;

const EXTENSIONS = {
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
};

const FORMATS = {
  ".mp3": "MP3",
  ".wav": "WAV",
  ".ogg": "OGG",
  ".m4a": "M4A",
};

/** Noms réservés par Windows : un fichier « CON.mp3 » ne peut pas être créé. */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Lit le paramètre `ids` (identifiants séparés par des virgules) de `req.query`.
 * @returns `undefined` si absent (toute la bibliothèque), un tableau
 *          d'identifiants uniques, ou `null` si la valeur est invalide.
 */
export function parseTrackIds(query) {
  // Avec l'analyseur de query d'Express 5, `ids[]=x` donne une clé « ids[] »
  // distincte : sans ce refus, elle serait ignorée et TOUT serait exporté.
  if (Object.keys(query).some((key) => /^ids\[/.test(key))) return null;
  const raw = query.ids;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return null; // paramètre répété ou structuré
  const ids = raw.split(",").map((id) => id.trim());
  if (ids.some((id) => !/^[a-f0-9]{24}$/i.test(id))) return null;
  const unique = [...new Set(ids.map((id) => id.toLowerCase()))];
  return unique.length <= MAX_EXPORT_IDS ? unique : null;
}

/** Extension d'un fichier stocké, ou à défaut celle de son type MIME. */
export function extensionFor(track) {
  const extension = path.extname(track.storedName || "").toLowerCase();
  return FORMATS[extension] ? extension : EXTENSIONS[track.mimeType] || extension;
}

/**
 * Nom de fichier valable sur Windows, macOS et Linux, à partir d'un titre.
 * Les accents sont conservés : l'archive déclare ses noms en UTF-8.
 */
export function safeFileName(title, fallback = "piste") {
  let name = String(title ?? "")
    .normalize("NFC")
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");
  name = [...name].slice(0, 100).join("").trim();
  if (!name) return fallback;
  return WINDOWS_RESERVED.test(name) ? `_${name}` : name;
}

/**
 * Noms uniques dans l'archive : « Titre.mp3 », « Titre (2).mp3 »…
 * La comparaison ignore la casse (Windows et macOS ne distinguent pas
 * « Blues.mp3 » de « blues.mp3 »).
 */
export function uniqueNames(items) {
  const used = new Set();
  return items.map(({ base, extension }) => {
    let candidate = `${base}${extension}`;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${base} (${n})${extension}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/**
 * Manifeste CSV de l'export, lisible dans un tableur.
 * Séparateur « ; » et marque d'ordre des octets (BOM) UTF-8 : Excel en
 * version française ouvre alors correctement les colonnes et les accents.
 *
 * @param {{ file: string, track: object, status: string }[]} rows
 */
export function manifestCsv(rows) {
  const header = ["fichier", "titre", "nom_d_origine", "format", "taille_octets", "ajoutee_le", "statut"];
  const lines = rows.map(({ file, track, status }) => [
    file,
    track.title,
    track.originalName,
    FORMATS[extensionFor(track)] || track.mimeType,
    String(track.size),
    new Date(track.createdAt).toISOString(),
    status,
  ]);
  const csv = [header, ...lines].map((line) => line.map(csvField).join(";")).join("\r\n");
  return Buffer.from(`﻿${csv}\r\n`, "utf8");
}

/** Met un champ entre guillemets s'il contient un séparateur, un guillemet ou un saut de ligne. */
function csvField(value) {
  const text = String(value ?? "");
  // Un champ commençant par = + - @ serait interprété comme une formule par
  // les tableurs (injection CSV) : on le neutralise avec une apostrophe.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Nom de l'archive proposée au téléchargement, ex. guitar-practice-cloud-2026-12-01.zip */
export function archiveName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `guitar-practice-cloud-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`;
}
