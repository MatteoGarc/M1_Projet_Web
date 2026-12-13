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
| PUT | [`/api/users/me/password`](#put-apiusersmepassword) | JWT + mot de passe | JSON `{currentPassword, newPassword}` | `204` sans corps |
| PUT | [`/api/users/me/email`](#put-apiusersmeemail) | JWT + mot de passe | JSON `{email, password}` | `200 AuthResponse` (nouveau token) |
| DELETE | [`/api/users/me`](#delete-apiusersme) | JWT + mot de passe | JSON `{password}` | `204` sans corps |
| GET | [`/api/tracks?page=1&limit=5`](#get-apitracks) | JWT | — | `200 Page<Track>` |
| GET | [`/api/tracks/export?ids=…`](#get-apitracksexport) | JWT | — | `200` archive ZIP (`application/zip`) |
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
- Les opérations sensibles du compte (mot de passe, email, suppression) exigent **en plus** le mot de passe actuel dans le corps de la requête : un token volé ne suffit pas à prendre le contrôle du compte.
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
| `401` | Authentification absente, invalide ou identifiants incorrects. Le frontend ferme alors la session, sauf sur `/api/auth/*`. |
| `403` | Mot de passe de **confirmation** incorrect (routes du compte). Ce n'est pas un `401`, pour ne pas fermer la session. |
| `404` | Ressource inexistante, ou appartenant à un autre utilisateur |
| `409` | Email déjà utilisé |
| `413` | Export trop volumineux (archive ZIP de plus de 4 Gio) |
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

### `PUT /api/users/me/password`

Change le mot de passe de l'utilisateur connecté. **JWT obligatoire**, et le mot de passe actuel doit être fourni.

**Corps (JSON)**

```json
{ "currentPassword": "MotDePasse123!", "newPassword": "NouveauSecret456!" }
```

| Champ | Règles |
|---|---|
| `currentPassword` | Obligatoire ; vérifié par bcrypt |
| `newPassword` | Au moins 8 caractères ; enregistré uniquement sous forme de hash |

**`204`** : sans corps. La session en cours reste ouverte. Les tokens déjà émis restent valables jusqu'à leur expiration (voir [`docs/LIMITES.md`](docs/LIMITES.md)).

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Le nouveau mot de passe doit contenir au moins 8 caractères" }` | `newPassword` absent ou trop court (vérifié en premier) |
| `400` | `{ "message": "Mot de passe requis" }` | `currentPassword` absent ou vide |
| `401` | voir [Authentification](#authentification) | |
| `403` | `{ "message": "Mot de passe actuel incorrect" }` | Mot de passe actuel faux |
| `404` | `{ "message": "Utilisateur inconnu" }` | Compte supprimé |

> Un mot de passe de confirmation faux renvoie **`403`** et non `401`. `401` signifie « session invalide » : le frontend fermerait la session et renverrait vers `/login`.

---

### `PUT /api/users/me/email`

Change l'adresse email de l'utilisateur connecté. **JWT obligatoire**, et le mot de passe actuel doit être fourni.

**Corps (JSON)**

```json
{ "email": "camille.nouvelle@example.com", "password": "MotDePasse123!" }
```

| Champ | Règles |
|---|---|
| `email` | Espaces retirés, converti en minuscules ; format `quelque-chose@domaine.extension` sans espace ; unique, sans tenir compte de la casse |
| `password` | Obligatoire ; mot de passe actuel |

**`200`** : un objet `AuthResponse`, avec un **nouveau token**, car le JWT contient l'email. Le client doit remplacer l'ancien token. Garder la même adresse est accepté et ne modifie rien.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Adresse email invalide" }` | Email absent ou mal formé (vérifié en premier) |
| `400` | `{ "message": "Mot de passe requis" }` | `password` absent ou vide |
| `401` | voir [Authentification](#authentification) | |
| `403` | `{ "message": "Mot de passe incorrect" }` | Mot de passe faux |
| `404` | `{ "message": "Utilisateur inconnu" }` | Compte supprimé |
| `409` | `{ "message": "Email déjà utilisé" }` | Adresse déjà prise par un autre compte, y compris lors de deux demandes simultanées |

---

### `DELETE /api/users/me`

Supprime **définitivement** le compte de l'utilisateur connecté : toutes ses pistes (métadonnées et fichiers audio), puis l'utilisateur. **JWT obligatoire**, et le mot de passe actuel doit être fourni **dans le corps** de la requête.

**Corps (JSON)**

```json
{ "password": "MotDePasse123!" }
```

**`204`** : sans corps. L'adresse email est libérée : elle peut servir à une nouvelle inscription. Les anciens tokens n'ouvrent plus aucune donnée (`GET /api/users/me` répond `404`).

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Mot de passe requis" }` | Corps absent ou `password` vide |
| `401` | voir [Authentification](#authentification) | |
| `403` | `{ "message": "Mot de passe incorrect" }` | Mot de passe faux : rien n'est supprimé |
| `404` | `{ "message": "Utilisateur inconnu" }` | Compte déjà supprimé |
| `500` | `{ "message": "Compte supprimé, mais N fichier(s) audio n'ont pas pu être effacés du serveur", "accountDeleted": true }` | **État partiel** : le compte et les métadonnées sont supprimés, mais des fichiers sont restés sur le disque. `accountDeleted: true` indique au client de fermer la session. Un fichier déjà absent n'est pas une erreur. |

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

### `GET /api/tracks/export`

Télécharge la bibliothèque de l'utilisateur connecté, ou une sélection de pistes, dans une **archive ZIP** construite à la volée. **JWT obligatoire**, sans corps de requête.

**Paramètre de query** (optionnel, présent au maximum une fois)

| Paramètre | Valeur absente | Valeurs acceptées |
|---|---|---|
| `ids` | toute la bibliothèque | Identifiants de pistes (24 caractères hexadécimaux) séparés par des virgules ; espaces autour tolérés ; doublons ignorés ; **200 au maximum** |

Les identifiants inconnus, ou ceux d'un autre utilisateur, sont **ignorés sans erreur**. Une piste d'autrui n'est jamais exportée, et son existence n'est pas révélée.

```bash
curl -H "Authorization: Bearer $TOKEN" -OJ http://localhost:3000/api/tracks/export
curl -H "Authorization: Bearer $TOKEN" -OJ "http://localhost:3000/api/tracks/export?ids=6750a2c4c3d4e5f6a7b8c9e1,6750a2c4c3d4e5f6a7b8c9e2"
```

**`200`** : l'archive, envoyée en flux.

| En-tête | Valeur |
|---|---|
| `Content-Type` | `application/zip` |
| `Content-Length` | Taille exacte de l'archive, calculée avant l'envoi : le client peut afficher une progression réelle |
| `Content-Disposition` | `attachment; filename="guitar-practice-cloud-AAAA-MM-JJ.zip"` |
| `X-Exported-Tracks` | Nombre de pistes présentes dans l'archive |
| `X-Missing-Tracks` | Nombre de pistes dont le fichier est absent du disque (voir ci-dessous) |
| `Cache-Control` | `no-store` |

**Contenu de l'archive** (fichiers rangés sans compression, noms en UTF-8) :

```
pistes/<titre>.<extension d'origine>   une entrée par piste, de la plus récente à la plus ancienne
bibliotheque.csv                       manifeste
```

- Les noms de fichiers viennent du **titre** de chaque piste. Les caractères interdits sous Windows (`<>:"/\|?*`) sont remplacés par une espace et la longueur est limitée à 100 caractères. Deux titres identiques, sans tenir compte de la casse, donnent « Titre.mp3 » et « Titre (2).mp3 ».
- `bibliotheque.csv` : UTF-8 avec BOM, séparateur `;`, colonnes `fichier;titre;nom_d_origine;format;taille_octets;ajoutee_le;statut`. Une cellule commençant par `=`, `+`, `-` ou `@` est préfixée d'une apostrophe, pour qu'un tableur ne l'exécute pas comme une formule.
- Une piste dont le fichier a **disparu du disque** n'empêche pas l'export des autres : elle est absente du dossier `pistes/`, listée dans le manifeste avec le statut `fichier introuvable sur le serveur`, et comptée dans `X-Missing-Tracks`.

**Erreurs**

| Statut | Corps | Cas |
|---|---|---|
| `400` | `{ "message": "Sélection de pistes invalide" }` | `ids` vide, mal formé, répété (`ids=a&ids=b`), structuré (`ids[]=…`) ou de plus de 200 identifiants |
| `401` | voir [Authentification](#authentification) | Vérifié **avant** tout accès aux données |
| `404` | `{ "message": "Aucune piste à exporter" }` | Bibliothèque vide, ou aucune des pistes demandées n'appartient à l'utilisateur |
| `413` | `{ "message": "Export trop volumineux (4 Go maximum) : sélectionnez moins de pistes" }` | L'archive dépasserait 4 Gio ou 65 535 fichiers (le format ZIP64 n'est pas géré) |

Si une erreur survient **pendant** l'envoi, les en-têtes sont déjà partis : le serveur coupe la connexion au lieu d'envoyer une archive tronquée, et le client voit un téléchargement en échec.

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
