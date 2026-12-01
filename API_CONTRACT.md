# Contrat HTTP de l'API

Ce document décrit toutes les routes de l'API Guitar Practice Cloud. Pour chacune, il précise la méthode, l'URL, l'authentification, les paramètres, le corps, les réponses et les erreurs.
Il fait référence : toute route ajoutée ou modifiée doit être mise à jour ici dans la même modification (voir [`CONTRIBUTING.md`](CONTRIBUTING.md)).

Le contrat ne dépend pas du choix de persistance. Le backend actuel stocke les utilisateurs et les métadonnées des pistes dans MongoDB (via Mongoose), et le contenu des fichiers audio sur le disque du serveur.

## Sommaire

| Méthode | Route | Auth | Requête | Réponse en cas de succès |
|---|---|---|---|---|
| GET | [`/api/health`](#get-apihealth) | — | — | `200 { "status": "ok" }` |
| POST | [`/api/auth/register`](#post-apiauthregister) | — | JSON `{name, email, password}` | `201 AuthResponse` |
| POST | [`/api/auth/login`](#post-apiauthlogin) | — | JSON `{email, password}` | `200 AuthResponse` |
| GET | [`/api/users/me`](#get-apiusersme) | JWT | — | `200 User` |
| PUT | [`/api/users/me`](#put-apiusersme) | JWT | JSON `{name}` | `200 User` |
| GET | [`/api/tracks?page=1&limit=5`](#get-apitracks) | JWT | — | `200 Page<Track>` |
| POST | [`/api/tracks`](#post-apitracks) | JWT | multipart : `audio`, `title` | `201 Track` |
| GET | [`/api/tracks/:id/audio`](#get-apitracksidaudio) | JWT | — | `200` contenu binaire du fichier audio |
| DELETE | [`/api/tracks/:id`](#delete-apitracksid) | JWT | — | `204` sans corps |

---

## Généralités

### Adresse de base

| Contexte | URL de base |
|---|---|
| Backend lancé seul | `http://localhost:3000/api` (port réglable par `PORT`) |
| Frontend en développement (`ng serve`) | `http://localhost:4200/api`, relayé vers le port 3000 par `proxy.conf.json` |

Les corps de requête et de réponse sont en JSON (UTF-8), sauf l'upload (`multipart/form-data`) et la lecture audio (contenu binaire).

### Authentification

Toutes les routes, sauf `/api/health`, `/api/auth/register` et `/api/auth/login`, exigent l'en-tête :

```
Authorization: Bearer <token>
```

- Le token est un **JWT** signé avec `JWT_SECRET` (algorithme HS256, celui par défaut de `jsonwebtoken`). Il est renvoyé par l'inscription et la connexion.
- Il contient `sub` (identifiant MongoDB de l'utilisateur), `email`, `iat` et `exp`. Il ne contient jamais le mot de passe.
- Il est **valable 2 heures** et il n'existe pas de route de renouvellement. À expiration, il faut se reconnecter.
- L'authentification est vérifiée **avant** tout autre contrôle (pagination, fichier envoyé…). Une requête sans token valide reçoit toujours un `401`, même si elle est par ailleurs invalide, et aucun fichier n'est écrit.

| Cas | Statut | Corps |
|---|---|---|
| En-tête absent, ou sans le préfixe `Bearer ` | `401` | `{ "message": "Authentification requise" }` |
| Token mal formé, mal signé ou expiré | `401` | `{ "message": "Jeton invalide ou expiré" }` |

### Format des erreurs

Les erreurs prévues par l'API ont toutes la même forme :

```json
{ "message": "Texte lisible par un humain" }
```

| Statut | Signification |
|---|---|
| `400` | Données invalides (validation, pagination, fichier refusé) |
| `401` | Authentification absente, invalide ou identifiants incorrects |
| `404` | Ressource inexistante, ou appartenant à un autre utilisateur |
| `409` | Email déjà utilisé |
| `500` | Erreur serveur inattendue |

Certaines réponses **ne sont pas en JSON**. Elles sont produites par le gestionnaire d'erreurs par défaut d'Express, en HTML :

- une route inconnue (`404 Cannot GET /api/…`) ;
- un corps JSON mal formé (`400`) ;
- une erreur inattendue (`500`).

Le client ne doit donc pas supposer qu'un corps d'erreur est toujours du JSON. Le frontend gère ce cas dans `http-error-message.ts`.

### Types

#### `User`

```json
{
  "id": "6750a1b2c3d4e5f6a7b8c9d0",
  "name": "Camille Martin",
  "email": "camille.martin@example.com",
  "createdAt": "2026-12-01T13:42:10.512Z"
}
```

Le hash du mot de passe n'est jamais renvoyé.

#### `AuthResponse`

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…",
  "user": { "id": "…", "name": "Camille Martin", "email": "camille.martin@example.com", "createdAt": "…" }
}
```

#### `Track`

```json
{
  "id": "6750a2c4c3d4e5f6a7b8c9e1",
  "ownerId": "6750a1b2c3d4e5f6a7b8c9d0",
  "title": "Blues en La – 90 BPM",
  "originalName": "blues-la-90.mp3",
  "mimeType": "audio/mpeg",
  "size": 352812,
  "createdAt": "2026-12-01T13:48:02.117Z"
}
```

| Champ | Description |
|---|---|
| `id` | Identifiant de la piste, à utiliser dans `/api/tracks/:id/…` |
| `ownerId` | Identifiant du propriétaire, c'est-à-dire l'utilisateur connecté |
| `title` | Titre choisi à l'upload, ou nom du fichier par défaut |
| `originalName` | Nom du fichier tel qu'envoyé par le client |
| `mimeType` | Type MIME déclaré à l'upload, renvoyé tel quel lors de la lecture |
| `size` | Taille en octets |
| `createdAt` | Date d'ajout (ISO 8601, UTC) |

Le nom du fichier sur le disque du serveur (`storedName`) n'est **jamais** exposé.

> **Écart connu.** Dans `GET /api/tracks`, chaque élément contient en plus les champs techniques `updatedAt` et `__v`, absents de la réponse de `POST /api/tracks`. Le client ne doit pas s'appuyer dessus.

#### `Page<T>`

```json
{ "items": [ /* T… */ ], "page": 1, "limit": 5, "total": 12, "pages": 3 }
```

---

## Routes

### `GET /api/health`

Vérifie que l'API répond. Route **publique**, sans corps de requête.

**`200`**

```json
{ "status": "ok" }
```

Cette route ne vérifie pas l'état de MongoDB. Le serveur n'ouvre son port qu'une fois connecté à la base, donc une réponse prouve que la connexion a réussi au démarrage.

---

### `POST /api/auth/register`

Crée un compte et ouvre une session. Route **publique**.

**Corps (JSON)**

| Champ | Obligatoire | Règles |
|---|---|---|
| `name` | oui | Espaces de début et de fin retirés ; au moins 2 caractères |
| `email` | oui | Converti en minuscules et sans espaces autour ; unique, sans tenir compte de la casse. Le **format n'est pas vérifié** par le backend. |
| `password` | oui | Au moins 8 caractères. Stocké uniquement sous forme de hash bcrypt (coût 10). |

```json
{ "name": "Camille Martin", "email": "camille.martin@example.com", "password": "MotDePasse123!" }
```

**`201`** : un objet `AuthResponse`.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Nom, email et mot de passe de 8 caractères requis" }` | Champ absent ou vide, mot de passe trop court |
| `400` | Message de validation Mongoose, par exemple ``"User validation failed: name: Path `name` (`A`) is shorter than the minimum allowed length (2)."`` | Nom trop court après retrait des espaces |
| `409` | `{ "message": "Email déjà utilisé" }` | Email déjà inscrit (casse ignorée) |

---

### `POST /api/auth/login`

Vérifie les identifiants et ouvre une session. Route **publique**.

**Corps (JSON)**

```json
{ "email": "camille.martin@example.com", "password": "MotDePasse123!" }
```

L'email est comparé sans tenir compte de la casse.

**`200`** : un objet `AuthResponse`.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `401` | `{ "message": "Identifiants incorrects" }` | Email inconnu, mot de passe faux ou champ absent. La réponse est la même dans tous les cas, ce qui empêche de deviner quels emails sont inscrits. |

Au démarrage, le backend crée s'il n'existe pas un **compte de démonstration** : `demo@example.com` / `Demo1234!`.

---

### `GET /api/users/me`

Renvoie le profil de l'utilisateur identifié par le token. **JWT obligatoire**, sans corps de requête.

**`200`** : un objet `User`.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `401` | voir [Authentification](#authentification) | |
| `404` | `{ "message": "Utilisateur inconnu" }` | Token valide mais compte supprimé de la base |

---

### `PUT /api/users/me`

Modifie le nom de l'utilisateur connecté. **JWT obligatoire.** Seul `name` est pris en compte : tout autre champ (email, mot de passe…) est ignoré.

**Corps (JSON)**

```json
{ "name": "Camille M." }
```

| Champ | Règles |
|---|---|
| `name` | Espaces de début et de fin retirés ; au moins 2 caractères. S'il est **absent**, rien n'est modifié et la réponse est `200` avec le profil actuel. |

**`200`** : un objet `User` à jour.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | Message de validation Mongoose (`"Validation failed: name: …"`) | Nom vide ou trop court |
| `401` | voir [Authentification](#authentification) | |
| `404` | `{ "message": "Utilisateur inconnu" }` | Compte supprimé |

---

### `GET /api/tracks`

Renvoie une page des pistes de l'utilisateur connecté. **JWT obligatoire**, sans corps de requête.

**Paramètres de query** (optionnels, chacun présent au maximum une fois)

| Paramètre | Valeur absente | Valeurs acceptées et normalisation |
| --- | --- | --- |
| `page` | `1` | Entier décimal sûr ; zéro ou entier négatif ramené à `1` |
| `limit` | `5` | Entier décimal sûr ; zéro ramené à `5`, entier négatif à `1`, entier supérieur à `20` plafonné à `20` |

Les valeurs fournies doivent contenir uniquement des chiffres, avec éventuellement un signe `-` initial, sans espace. Les zéros initiaux sont acceptés. Sont refusés : les valeurs décimales (y compris `2.0`), les notations exponentielles ou hexadécimales, `NaN`, `Infinity`, les textes et les chaînes vides. Les tableaux, les objets (`page[x]=1`) et les paramètres répétés sont également refusés.

La valeur de chaque paramètre doit être un entier sûr JavaScript (valeur absolue au plus `9007199254740991`), avant normalisation. Après normalisation, le décalage `(page - 1) × limit` doit lui aussi être un entier sûr. Ces vérifications ont lieu avant toute requête MongoDB.

**`200`** : un objet `Page<Track>`.

- `page` et `limit` sont les valeurs normalisées.
- `items` contient **uniquement les pistes de l'utilisateur connecté**, triées de la plus récente à la plus ancienne.
- `total` est le nombre total de ses pistes, et `pages = max(1, ceil(total / limit))`.
- Une bibliothèque vide, ou une page au-delà de la dernière, renvoie `items: []`. La page demandée n'est pas ramenée à la dernière.

```json
{"items":[],"page":1,"limit":5,"total":0,"pages":1}
```

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Paramètres de pagination invalides" }` | Paramètre invalide ou décalage non sûr |
| `401` | voir [Authentification](#authentification) | Vérifié **avant** la pagination |
| `500` | non garanti (voir [Format des erreurs](#format-des-erreurs)) | Erreur serveur inattendue |

Exemples : `page=1.5`, `page=Infinity`, `limit=NaN`, `page=text`, `limit=`, `page=1&page=2` et `page=9007199254740991&limit=20` renvoient `400`. `page=-4&limit=500` renvoie la page `1` avec au plus `20` pistes.

---

### `POST /api/tracks`

Ajoute une piste audio à la bibliothèque de l'utilisateur. C'est la route qu'utilisent à la fois l'import manuel et l'enregistreur. **JWT obligatoire.**

**Corps (`multipart/form-data`)**

| Champ | Type | Obligatoire | Règles |
|---|---|---|---|
| `audio` | fichier | oui | Un seul fichier. Types MIME acceptés : `audio/mpeg` (MP3), `audio/wav`, `audio/x-wav`, `audio/ogg`, `audio/mp4`, `audio/x-m4a` (M4A). Taille maximale : 25 Mo, soit 26 214 400 octets. |
| `title` | texte | non | Espaces de début et de fin retirés. S'il est absent ou vide, le nom du fichier est utilisé. Le backend n'impose pas de longueur maximale ; le frontend la limite à 120 caractères. |

Ne fixez pas vous-même l'en-tête `Content-Type` : le client HTTP ajoute la délimitation (`boundary`) du multipart.

```bash
curl -X POST http://localhost:3000/api/tracks \
  -H "Authorization: Bearer $TOKEN" \
  -F "title=Blues en La – 90 BPM" \
  -F "audio=@blues-la-90.mp3;type=audio/mpeg"
```

- Le type MIME vérifié est **celui que déclare le client**. Le contenu réel du fichier n'est pas analysé.
- Le fichier est enregistré sous un nom aléatoire (UUID suivi de l'extension d'origine) dans le dossier des uploads.
- Si l'enregistrement dans MongoDB échoue après l'écriture du fichier, celui-ci est supprimé.

**`201`** : un objet `Track`.

**Erreurs** (aucun fichier n'est conservé dans ces cas)

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Fichier audio requis" }` | Aucun fichier dans le champ `audio` |
| `400` | `{ "message": "Format audio non accepté" }` | Type MIME hors de la liste. Refusé **avant** l'écriture sur disque. |
| `400` | `{ "message": "File too large" }` | Fichier de plus de 25 Mo (message de Multer, en anglais) |
| `400` | `{ "message": "Unexpected field" }` | Fichier envoyé sous un autre nom de champ que `audio`, ou plusieurs fichiers |
| `400` | Message de validation Mongoose | `title` composé uniquement d'espaces |
| `401` | voir [Authentification](#authentification) | Vérifié **avant** la lecture du fichier |

---

### `GET /api/tracks/:id/audio`

Renvoie le contenu du fichier audio d'une piste. **JWT obligatoire.**

| Paramètre | Description |
|---|---|
| `:id` | Identifiant de la piste (`Track.id`) |

**`200`** : le contenu binaire du fichier, avec `Content-Type` égal au `mimeType` de la piste.

- Les requêtes partielles (`Range`) sont prises en charge : `206 Partial Content`, ou `416` si la plage demandée est impossible.
- Une balise `<audio src="…">` ne peut pas envoyer l'en-tête `Authorization`. Le frontend télécharge donc la piste en `Blob` avec `HttpClient`, puis la lit à partir d'une URL d'objet locale.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `401` | voir [Authentification](#authentification) | |
| `404` | `{ "message": "Piste inconnue" }` | Piste inexistante **ou appartenant à un autre utilisateur**. Les deux cas sont indiscernables, ce qui ne révèle pas l'existence d'une piste d'autrui. |
| `404` | `{ "message": "Ressource inconnue" }` | `:id` n'est pas un identifiant MongoDB valide |
| `404` | réponse par défaut d'Express (non JSON) | Métadonnée présente mais fichier absent du disque |

---

### `DELETE /api/tracks/:id`

Supprime une piste : sa métadonnée **et** son fichier audio. **JWT obligatoire**, sans corps de requête.

**`204`** : sans corps.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `401` | voir [Authentification](#authentification) | |
| `404` | `{ "message": "Piste inconnue" }` | Piste inexistante ou appartenant à un autre utilisateur |
| `404` | `{ "message": "Ressource inconnue" }` | `:id` invalide |
| `500` | `{ "message": "Métadonnée supprimée, mais fichier audio non supprimé" }` | **État partiel** : la piste n'apparaît plus dans la liste, mais son fichier est resté sur le disque. L'erreur est journalisée côté serveur. |
