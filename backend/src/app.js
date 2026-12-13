import express from "express";
import cors from "cors";
import multer from "multer";
import jwt from "jsonwebtoken";
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { User } from "./models/User.js";
import { Track } from "./models/Track.js";
import { parsePagination } from "./pagination.js";
import { writeZip, zipSize, ZIP_MAX_ENTRIES, ZIP_MAX_SIZE, ZipAbortedError } from "./zip.js";
import {
  archiveName,
  extensionFor,
  manifestCsv,
  parseTrackIds,
  safeFileName,
  uniqueNames,
} from "./export.js";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MIN_PASSWORD_LENGTH = 8;

/**
 * Format d'email volontairement simple : « quelque chose @ domaine . extension »,
 * sans espace. La seule vraie preuve d'une adresse est un email de
 * confirmation, que l'application n'envoie pas (voir docs/LIMITES.md).
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Les types MIME autorisés correspondent aux formats demandés dans le sujet.
const allowed = new Set([
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
]);

/**
 * Build an application without opening a port or a database connection.
 *
 * `uploadsDir` (variable UPLOADS_DIR) permet de placer les fichiers audio sur
 * un volume persistant chez un hébergeur. `frontendDir` (variable
 * FRONTEND_DIR) fait servir le build Angular par Express : frontend et API
 * partagent alors la même origine, sans serveur web frontal.
 */
export function createApp({
  uploadsDir = process.env.UPLOADS_DIR || path.resolve("data/uploads"),
  jwtSecret = process.env.JWT_SECRET || "tp1-development-secret",
  frontendDir = process.env.FRONTEND_DIR || undefined,
} = {}) {
  const UPLOADS = path.resolve(uploadsDir);
  const SECRET = jwtSecret;
  try {
    fs.mkdirSync(UPLOADS, { recursive: true });
    console.log(`[startup] Dossier des uploads prêt : ${UPLOADS}`);
  } catch (error) {
    console.error("[startup] Impossible de créer le dossier des uploads", error);
    throw error;
  }
  /**
   * Crée un jeton JWT contenant uniquement l'identité nécessaire à l'API.
   * Le mot de passe n'est jamais placé dans le token. `sub` signifie subject
   * et contient l'identifiant MongoDB de l'utilisateur.
   */
  function token(user) {
    console.log(`[auth] Création d'un token pour l'utilisateur ${user.id}`);
    return jwt.sign({ sub: user.id, email: user.email }, SECRET, {
      expiresIn: "2h",
    });
  }

  /** Middleware Express qui protège les routes privées. */
  function auth(req, res, next) {
    const raw = req.headers.authorization;

    // Le token est transmis dans l'en-tête Authorization sous la forme
      // "Authorization: Bearer <token>". Le préfixe "Bearer " est obligatoire pour que
      // le middleware sache qu'il s'agit d'un JWT et non d'un autre type de jeton.
    if (!raw?.startsWith("Bearer ")) {
      console.warn(`[auth] Authorization absente pour ${req.method} ${req.path}`);
      return res.status(401).json({ message: "Authentification requise" });
    }

    try {
      // jwt.verify vérifie la signature et la date d'expiration du token.
      // On ne logue jamais sa valeur, car un JWT permettrait une usurpation.
      req.auth = jwt.verify(raw.slice(7), SECRET);
      console.log(`[auth] Token accepté pour ${req.auth.sub}`);
      next();
    } catch (error) {
      console.error("[auth] Token invalide ou expiré", error);
      return res.status(401).json({ message: "Jeton invalide ou expiré" });
    }
  }

  /*
   * Multer transforme une requête HTTP multipart/form-data en données exploitables
   * par Express et traite les fichiers envoyés par un formulaire HTML.
   * Documentation officielle : https://github.com/expressjs/multer
   *
   * diskStorage indique que Multer écrit directement le fichier sur disque.
   * Chaque callback doit appeler cb(error, value) : null signifie qu'il n'y a
   * pas d'erreur. Le nom aléatoire évite les collisions entre utilisateurs.
   */
  const storage = multer.diskStorage({
    destination: (_request, _file, callback) => {
      console.debug(`[multer] Destination sélectionnée : ${UPLOADS}`);
      callback(null, UPLOADS);
    },
    filename: (_request, file, callback) => {
      const filename =
        crypto.randomUUID() + path.extname(file.originalname).toLowerCase();
      console.log(`[multer] Nom de stockage généré pour ${file.originalname}`);
      callback(null, filename);
    },
  });

  /*
   * limits.fileSize protège le serveur contre les fichiers trop volumineux.
   * fileFilter est appelé avant l'enregistrement : accepter le fichier appelle
   * callback(null, true), le refuser transmet une vraie Error à Express.
   */
  const upload = multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: (_request, file, callback) => {
      // Seuls les types MIME audio demandés dans le sujet sont acceptés.
      if (allowed.has(file.mimetype)) {
        console.log(`[multer] Type accepté : ${file.mimetype}`);
        return callback(null, true);
      }

      const error = new Error("Format audio non accepté");
      console.error(`[multer] Type refusé : ${file.mimetype}`, error);
      return callback(error);
    },
  });

  const app = express();

  // Journaliser la fin de chaque requête permet de suivre méthode, URL,
  // statut et durée sans exposer les corps contenant des mots de passe.
  app.use((req, res, next) => {
    const startedAt = Date.now();
    res.on("finish", () => {
      console.log(
        `[http] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - startedAt} ms)`,
      );
    });
    next();
  });

  // CORS est nécessaire pour que le frontend Angular puisse appeler l'API.
  // C'est-à-dire que le navigateur autorise les requêtes cross-origin depuis localhost:4200.
  // Dans un vrai projet, il est recommandé de limiter les origines autorisées.
  app.use(cors());

  // Express ne gère pas nativement le JSON : ce middleware transforme le corps JSON en objet JavaScript 
  // accessible via req.body.
  // Il est placé avant les routes pour que toutes les requêtes JSON soient traitées.
  app.use(express.json());

  /** Endpoint public utilisé pour vérifier que l'API répond. */
  app.get("/api/health", (_req, res) => {
    console.log("[health] Vérification de l'API");
    res.json({ status: "ok" });
  });

  /** Requête POST pour "insertion" de donnée.
   * Inscrit un utilisateur et renvoie un token avec ses données publiques. 
   * @param {Object} req - La requête HTTP.
   * @param {Object} res - La réponse HTTP.
   * @param {Function} next - La fonction de middleware suivante.
   */
  app.post("/api/auth/register", async (req, res, next) => {
    try {
      const { name, email, password } = req.body || {};
      console.log(`[auth] Tentative d'inscription pour ${email || "email absent"}`);

      if (!name || !email || !password || password.length < 8) {
        console.warn("[auth] Inscription refusée : données invalides ou incomplètes");
        return res.status(400).json({
          message: "Nom, email et mot de passe de 8 caractères requis",
        });
      }

      // Vérifie si l'email est déjà utilisé avant de créer un nouvel utilisateur.
      if (await User.exists({ email: String(email).toLowerCase() })) {
        console.warn(`[auth] Email déjà utilisé : ${email}`);
        return res.status(409).json({ message: "Email déjà utilisé" });
      }

      // Crée l'utilisateur et le stocke dans MongoDB. Le mot de passe est haché
      // par le hook pre('validate') défini dans le schéma Mongoose.
      const user = await User.create({ name, email, password });
      console.log(`[auth] Utilisateur créé : ${user.id}`);
      res.status(201).json({ token: token(user), user: user.toPublic() });
    } catch (error) {
      console.error("[auth] Erreur pendant l'inscription", error);
      next(error);
    }
  });

  /** Vérifie les identifiants et ouvre une session JWT. Les identifiants sont envoyés dans le corps de la 
   * requête par un HTTP POST. */
  app.post("/api/auth/login", async (req, res, next) => {
    try {
        // req.body est déjà un objet JavaScript grâce au middleware express.json() placé plus haut.
        // il contient les champs email et password envoyés par le frontend Angular.
      const email = String(req.body?.email || "").toLowerCase();
      console.log(`[auth] Tentative de connexion pour ${email || "email absent"}`);

      // Sélectionne le mot de passe haché pour vérifier les identifiants.
      // User est un modèle Mongoose qui correspond au schéma défini dans models/User.js.
      // on envoie les requête à MongoDB via cet objet. Le mot de passe haché est stocké dans 
      // passwordHash, mais il n'est pas renvoyé par défaut dans les requêtes pour 
      // des raisons de sécurité.
      const user = await User.findOne({ email }).select("+passwordHash");

      if (!user || !(await user.verifyPassword(req.body?.password || ""))) {
        console.warn(`[auth] Identifiants incorrects pour ${email}`);
        return res.status(401).json({ message: "Identifiants incorrects" });
      }

      console.log(`[auth] Connexion réussie : ${user.id}`);
      res.json({ token: token(user), user: user.toPublic() });
    } catch (error) {
      console.error("[auth] Erreur pendant la connexion", error);
      next(error);
    }
  });

  /** Retourne le profil public de l'utilisateur identifié par le JWT. 
   * Les paramètres sont :
   * @param auth - Le middleware qui vérifie le JWT et ajoute req.auth. 
   * @param {Object} req - La requête HTTP.
   * @param {Object} res - La réponse HTTP.
   * @param {Function} next - La fonction de middleware suivante.
  */
  app.get("/api/users/me", auth, async (req, res, next) => {
    try {
        // req.auth.sub contient l'identifiant MongoDB de l'utilisateur 
        // extrait du JWT par le middleware auth. ici req.auth est un objet ajouté par le middleware 
        // auth à la requête, et sub est la propriété qui contient l'identifiant de l'utilisateur.
      const user = await User.findById(req.auth.sub);
      if (!user) {
        console.warn(`[user] Profil introuvable : ${req.auth.sub}`);
        return res.status(404).json({ message: "Utilisateur inconnu" });
      }

      console.log(`[user] Profil envoyé : ${user.id}`);
      res.json(user.toPublic());
    } catch (error) {
      console.error("[user] Erreur de lecture du profil", error);
      next(error);
    }
  });

  /** Modifie uniquement le nom de l'utilisateur connecté. */
  app.put("/api/users/me", auth, async (req, res, next) => {
    try {
      const user = await User.findByIdAndUpdate(
        req.auth.sub,
        { $set: { name: req.body?.name } },
        { new: true, runValidators: true },
      );

      if (!user) {
        console.warn(`[user] Mise à jour impossible : ${req.auth.sub}`);
        return res.status(404).json({ message: "Utilisateur inconnu" });
      }

      console.log(`[user] Nom mis à jour : ${user.id}`);
      res.json(user.toPublic());
    } catch (error) {
      console.error("[user] Erreur de mise à jour du profil", error);
      next(error);
    }
  });

  /**
   * Charge l'utilisateur connecté AVEC son hash, puis vérifie le mot de passe
   * fourni. Les opérations sensibles du compte (mot de passe, email,
   * suppression) exigent toutes cette confirmation : un token volé ne suffit
   * pas à prendre le contrôle du compte.
   *
   * Un mot de passe faux renvoie 403 et non 401 : 401 signifie « session
   * invalide » et déclencherait la déconnexion côté Angular.
   *
   * @returns l'utilisateur, ou `null` si une réponse d'erreur a déjà été envoyée.
   */
  async function confirmedUser(req, res, password, wrongPasswordMessage) {
    if (typeof password !== "string" || !password) {
      console.warn(`[user] Confirmation sans mot de passe pour ${req.auth.sub}`);
      res.status(400).json({ message: "Mot de passe requis" });
      return null;
    }
    const user = await User.findById(req.auth.sub).select("+passwordHash");
    if (!user) {
      console.warn(`[user] Compte introuvable : ${req.auth.sub}`);
      res.status(404).json({ message: "Utilisateur inconnu" });
      return null;
    }
    if (!(await user.verifyPassword(password))) {
      console.warn(`[user] Mot de passe de confirmation incorrect pour ${user.id}`);
      res.status(403).json({ message: wrongPasswordMessage });
      return null;
    }
    return user;
  }

  /** Change le mot de passe après vérification du mot de passe actuel. */
  app.put("/api/users/me/password", auth, async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH) {
        console.warn(`[user] Nouveau mot de passe refusé pour ${req.auth.sub} : trop court`);
        return res.status(400).json({
          message: `Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères`,
        });
      }

      const user = await confirmedUser(req, res, currentPassword, "Mot de passe actuel incorrect");
      if (!user) return;

      await user.setPassword(newPassword);
      await user.save();
      // Les tokens déjà émis restent valables jusqu'à leur expiration (2 h) :
      // le JWT est sans état. Voir docs/LIMITES.md.
      console.log(`[user] Mot de passe modifié : ${user.id}`);
      res.status(204).end();
    } catch (error) {
      console.error("[user] Erreur de changement de mot de passe", error);
      next(error);
    }
  });

  /**
   * Change l'adresse email. Le token contient l'email (`email` dans le JWT) :
   * un nouveau token est donc renvoyé, comme à la connexion.
   */
  app.put("/api/users/me/email", auth, async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
      if (!EMAIL_PATTERN.test(normalized)) {
        console.warn(`[user] Nouvel email refusé pour ${req.auth.sub} : format invalide`);
        return res.status(400).json({ message: "Adresse email invalide" });
      }

      const user = await confirmedUser(req, res, password, "Mot de passe incorrect");
      if (!user) return;

      if (normalized !== user.email) {
        if (await User.exists({ email: normalized, _id: { $ne: user._id } })) {
          console.warn(`[user] Nouvel email déjà utilisé : ${normalized}`);
          return res.status(409).json({ message: "Email déjà utilisé" });
        }
        user.email = normalized;
        try {
          await user.save();
        } catch (error) {
          // Deux comptes qui demandent le même email au même instant :
          // l'index unique de MongoDB refuse le second (code 11000).
          if (error?.code === 11000) {
            console.warn(`[user] Email pris pendant la modification : ${normalized}`, error);
            return res.status(409).json({ message: "Email déjà utilisé" });
          }
          throw error;
        }
        console.log(`[user] Email modifié : ${user.id}`);
      } else {
        console.log(`[user] Email inchangé : ${user.id}`);
      }

      res.json({ token: token(user), user: user.toPublic() });
    } catch (error) {
      console.error("[user] Erreur de changement d'email", error);
      next(error);
    }
  });

  /**
   * Supprime définitivement le compte : ses pistes (métadonnées et fichiers),
   * puis l'utilisateur. Le mot de passe est demandé dans le corps de la requête.
   */
  app.delete("/api/users/me", auth, async (req, res, next) => {
    try {
      const user = await confirmedUser(req, res, req.body?.password, "Mot de passe incorrect");
      if (!user) return;

      const tracks = await Track.find({ ownerId: user._id }).select("+storedName").lean();
      // Les métadonnées d'abord : une fois supprimées, plus aucune route ne
      // peut servir ces fichiers, même si leur effacement échoue ensuite.
      await Track.deleteMany({ ownerId: user._id });
      await User.deleteOne({ _id: user._id });
      console.log(`[user] Compte supprimé : ${user.id} (${tracks.length} piste(s))`);

      let failures = 0;
      for (const track of tracks) {
        const audioPath = path.join(UPLOADS, track.storedName);
        try {
          await fsPromises.unlink(audioPath);
        } catch (error) {
          if (error?.code === "ENOENT") {
            console.warn(`[user] Fichier déjà absent : ${audioPath}`);
          } else {
            failures++;
            console.error(`[user] Fichier audio non supprimé : ${audioPath}`, error);
          }
        }
      }

      if (failures > 0) {
        // Même logique que DELETE /api/tracks/:id : l'état partiel est signalé.
        // `accountDeleted` indique au client que le compte n'existe plus.
        return res.status(500).json({
          message: `Compte supprimé, mais ${failures} fichier(s) audio n'ont pas pu être effacés du serveur`,
          accountDeleted: true,
        });
      }
      res.status(204).end();
    } catch (error) {
      console.error("[user] Erreur de suppression du compte", error);
      next(error);
    }
  });

  /** Retourne une page des pistes appartenant exclusivement à l'utilisateur. */
  app.get("/api/tracks", auth, async (req, res, next) => {
    try {
      const pagination = parsePagination(req.query);
      if (!pagination) {
        return res.status(400).json({ message: "Paramètres de pagination invalides" });
      }
      const { page, limit, skip } = pagination;
      const filter = { ownerId: req.auth.sub };

      console.log(`[tracks] Lecture page=${page}, limit=${limit}, user=${req.auth.sub}`);

      // La lecture des pistes et le comptage total sont parallélisés pour réduire la latence.
      // on utilise Promise.all pour exécuter les deux opérations en parallèle. 
      // Track.find() récupère les pistes de l'utilisateur avec pagination, 
      // tandis que Track.countDocuments() compte le nombre total de pistes pour cet utilisateur.
      // Promise.all attend que les deux opérations soient terminées avant de continuer et les résultats
        // sont stockés dans les variables items et total.
      const [items, total] = await Promise.all([
        Track.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .select("-storedName")
          .lean(),
        Track.countDocuments(filter),
      ]);

      // items.map(track) crée un nouveau tableau publicItems en transformant chaque piste pour inclure 
      // uniquement les champs nécessaires à l'API.
      // L'identifiant MongoDB (_id) est converti en chaîne de caractères (id) pour être plus lisible 
      // côté frontend.
      // Le champ _id (généré par MongoDB) est supprimé pour éviter de l'exposer dans la réponse JSON.
      const publicItems = items.map((track) => ({
        ...track,
        id: String(track._id),
        _id: undefined,
      }));

      console.log(`[tracks] ${publicItems.length} piste(s) envoyée(s) sur ${total}`);

      // envoi de la réponse JSON avec les pistes publiques, la page actuelle, la limite par page, 
      // le nombre total de pistes et le nombre total de pages.
      res.json({
        items: publicItems,
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      });
    } catch (error) {
      console.error("[tracks] Erreur de pagination", error);
      next(error);
    }
  });

  /**
   * Exporte la bibliothèque (ou une sélection `?ids=a,b,c`) dans une archive
   * ZIP envoyée en flux : dossier `pistes/` avec les fichiers d'origine, et
   * manifeste `bibliotheque.csv`. Seules les pistes de l'utilisateur connecté
   * sont incluses ; un identifiant d'une autre personne est simplement ignoré.
   */
  app.get("/api/tracks/export", auth, async (req, res, next) => {
    try {
      const ids = parseTrackIds(req.query);
      if (ids === null) {
        console.warn(`[export] Sélection invalide pour ${req.auth.sub}`);
        return res.status(400).json({ message: "Sélection de pistes invalide" });
      }

      const filter = { ownerId: req.auth.sub, ...(ids ? { _id: { $in: ids } } : {}) };
      // `_id` départage deux pistes créées dans la même milliseconde.
      const tracks = await Track.find(filter).sort({ createdAt: -1, _id: -1 }).select("+storedName").lean();
      if (tracks.length === 0) {
        console.warn(`[export] Aucune piste à exporter pour ${req.auth.sub}`);
        return res.status(404).json({ message: "Aucune piste à exporter" });
      }

      // Taille réelle de chaque fichier sur le disque. Un fichier manquant
      // n'empêche pas l'export des autres : il est signalé dans le manifeste.
      const available = [];
      const missing = [];
      for (const track of tracks) {
        const audioPath = path.join(UPLOADS, track.storedName);
        try {
          const info = await fsPromises.stat(audioPath);
          available.push({ track, path: audioPath, size: info.size });
        } catch (error) {
          if (error?.code !== "ENOENT") throw error;
          console.error(`[export] Fichier audio absent du disque : ${audioPath}`, error);
          missing.push(track);
        }
      }

      const names = uniqueNames(
        available.map(({ track }) => ({ base: safeFileName(track.title), extension: extensionFor(track) })),
      );
      const manifest = manifestCsv([
        ...available.map(({ track }, index) => ({ file: `pistes/${names[index]}`, track, status: "exporté" })),
        ...missing.map((track) => ({ file: "", track, status: "fichier introuvable sur le serveur" })),
      ]);
      const entries = [
        ...available.map(({ track, path: audioPath, size }, index) => ({
          name: `pistes/${names[index]}`,
          date: new Date(track.createdAt),
          size,
          path: audioPath,
        })),
        { name: "bibliotheque.csv", date: new Date(), size: manifest.length, data: manifest },
      ];

      const size = zipSize(entries);
      if (size > ZIP_MAX_SIZE || entries.length > ZIP_MAX_ENTRIES) {
        console.warn(`[export] Archive trop volumineuse pour ${req.auth.sub} : ${size} octets`);
        return res.status(413).json({
          message: "Export trop volumineux (4 Go maximum) : sélectionnez moins de pistes",
        });
      }

      const filename = archiveName();
      console.log(
        `[export] Envoi de ${filename} : ${available.length} piste(s), ${missing.length} manquante(s), ${size} octets, user=${req.auth.sub}`,
      );
      res.set({
        "Content-Type": "application/zip",
        "Content-Length": String(size),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Exported-Tracks": String(available.length),
        "X-Missing-Tracks": String(missing.length),
        "Access-Control-Expose-Headers": "Content-Disposition, X-Exported-Tracks, X-Missing-Tracks",
        "Cache-Control": "no-store",
      });

      try {
        await writeZip(res, entries);
        res.end();
        console.log(`[export] Archive envoyée : ${filename}`);
      } catch (error) {
        if (error instanceof ZipAbortedError) {
          console.warn(`[export] Export interrompu par le client : ${filename}`);
        } else {
          // Les en-têtes sont déjà partis : on ne peut plus renvoyer une
          // erreur JSON. On coupe la connexion pour que le navigateur sache
          // que le téléchargement a échoué, au lieu d'un ZIP tronqué.
          console.error(`[export] Échec pendant l'envoi de ${filename}`, error);
          res.destroy(error);
        }
      }
    } catch (error) {
      console.error("[export] Erreur de préparation de l'export", error);
      next(error);
    }
  });

  /**
   * Reçoit le champ multipart audio et le champ texte title.
   * upload.single("audio") traite un seul fichier et le place dans req.file,
   * tandis que req.body.title contient le champ texte associé.
   * C'est ici qu'est fait l'upload de fichiers sur le serveur. 
   * Le middleware auth vérifie le JWT avant d'accepter l'upload.
   * Le middleware upload.single("audio") traite le fichier audio envoyé dans le champ "audio" du formulaire
   * ou de l'appel depuis le frontend avec un objet FormData.
   * Si le fichier est accepté, il est stocké sur le disque et ses métadonnées sont enregistrées 
   * dans MongoDB.
   */
  app.post(
    "/api/tracks",
    auth,
    upload.single("audio"),
    async (req, res, next) => {
      try {
        if (!req.file) {
          console.warn(`[tracks] Upload sans fichier par ${req.auth.sub}`);
          return res.status(400).json({ message: "Fichier audio requis" });
        }

        const track = await Track.create({
          ownerId: req.auth.sub,
          title: req.body.title || req.file.originalname,
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
        });

        console.log(`[tracks] Upload enregistré : ${track.id}`);
        res.status(201).json(track.toPublic());
      } catch (error) {
        console.error("[tracks] Erreur après l'enregistrement du fichier", error);

        // Si MongoDB échoue après l'écriture sur disque, on tente de nettoyer
        // le fichier orphelin. L'erreur de nettoyage est elle aussi loguée.
        if (req.file) {
          const uploadedPath = path.join(UPLOADS, req.file.filename);
          try {
            await fsPromises.unlink(uploadedPath);
            console.log(`[tracks] Fichier temporaire supprimé : ${uploadedPath}`);
          } catch (cleanupError) {
            console.error(
              `[tracks] Impossible de supprimer le fichier temporaire ${uploadedPath}`,
              cleanupError,
            );
          }
        }
        next(error);
      }
    },
  );

  /** Envoie le contenu binaire d'une piste après vérification de sa propriété. */
  app.get("/api/tracks/:id/audio", auth, async (req, res, next) => {
    try {
      const track = await Track.findOne({
        _id: req.params.id,
        ownerId: req.auth.sub,
      }).select("+storedName");

      if (!track) {
        console.warn(`[tracks] Audio introuvable ou interdit : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      const audioPath = path.join(UPLOADS, track.storedName);
      res.type(track.mimeType);
      // Ce callback permet de loguer le succès ou l'erreur du transfert.
      res.sendFile(audioPath, (error) => {
        if (error) {
          console.error(`[tracks] Erreur d'envoi audio ${track.id}`, error);
          if (!res.headersSent) next(error);
          return;
        }
        console.log(`[tracks] Audio envoyé : ${track.id}`);
      });
    } catch (error) {
      console.error("[tracks] Erreur de préparation du flux audio", error);
      next(error);
    }
  });

  /** Supprime la métadonnée et le fichier physique correspondant. */
  app.delete("/api/tracks/:id", auth, async (req, res, next) => {
    try {
      const track = await Track.findOneAndDelete({
        _id: req.params.id,
        ownerId: req.auth.sub,
      }).select("+storedName");

      if (!track) {
        console.warn(`[tracks] Suppression impossible : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      const audioPath = path.join(UPLOADS, track.storedName);
      try {
        await fsPromises.unlink(audioPath);
        console.log(`[tracks] Fichier supprimé : ${audioPath}`);
      } catch (error) {
        // L'exception n'est volontairement pas ignorée : l'administrateur doit
        // voir ce fichier orphelin si sa suppression échoue.
        console.error(`[tracks] Fichier audio non supprimé : ${audioPath}`, error);
        return res.status(500).json({
          message: "Métadonnée supprimée, mais fichier audio non supprimé",
        });
      }

      res.status(204).end();
    } catch (error) {
      console.error("[tracks] Erreur de suppression", error);
      next(error);
    }
  });

  if (frontendDir) serveFrontend(app, frontendDir);

  /** Gestionnaire central des erreurs connues de l'application. */
  app.use((error, _req, res, next) => {
    console.error("[error] Erreur reçue par le gestionnaire central", error);

    if (
      error instanceof multer.MulterError ||
      error?.message === "Format audio non accepté"
    ) {
      return res.status(400).json({ message: error.message });
    }
    if (error?.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    if (error?.name === "CastError") {
      return res.status(404).json({ message: "Ressource inconnue" });
    }

    next(error);
  });

  return app;
}

/**
 * Sert le build Angular (`dist/gpc/browser/`) après les routes de l'API.
 *
 * - les fichiers existants sont envoyés tels quels ;
 * - une URL de l'application (/tracks, /record…) renvoie index.html, pour
 *   qu'un rechargement de page fonctionne (application monopage) ;
 * - /api/* et les fichiers absents (/inconnu.js) ne reçoivent jamais
 *   index.html : ils gardent la réponse 404 habituelle d'Express.
 *
 * Le build n'a pas d'empreinte dans le nom de ses fichiers (main.js…) :
 * `no-cache` oblige le navigateur à revalider, pour voir chaque mise à jour.
 */
function serveFrontend(app, frontendDir) {
  const root = path.resolve(frontendDir);
  const indexHtml = path.join(root, "index.html");
  if (!fs.existsSync(indexHtml)) {
    const error = new Error(`Build Angular introuvable : ${indexHtml}`);
    console.error("[startup] FRONTEND_DIR ne contient pas index.html", error);
    throw error;
  }
  const noCache = (res) => res.set("Cache-Control", "no-cache");

  app.use(express.static(root, { index: false, setHeaders: noCache }));
  app.get("/{*page}", (req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/") || path.extname(req.path)) return next();
    noCache(res);
    res.sendFile(indexHtml, (error) => {
      if (error) {
        console.error(`[frontend] Erreur d'envoi de index.html pour ${req.path}`, error);
        if (!res.headersSent) next(error);
      }
    });
  });
  console.log(`[startup] Frontend servi depuis ${root}`);
}
