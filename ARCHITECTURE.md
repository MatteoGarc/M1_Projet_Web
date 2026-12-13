# Architecture de Guitar Practice Cloud

Ce document décrit l'organisation technique du projet : les blocs qui le composent, leurs échanges et les technologies utilisées.
Pour la présentation générale et l'équipe, voir [`PRESENTATION.md`](PRESENTATION.md). Pour le détail des routes, voir [`API_CONTRACT.md`](API_CONTRACT.md). Les limites de cette architecture et les pistes d'évolution sont dans [`docs/LIMITES.md`](docs/LIMITES.md), et sa mise en production dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md).

## Vue d'ensemble

L'application suit une architecture **client / serveur en trois couches** :

1. un **client riche** Angular, qui exécute tout le traitement audio dans le navigateur (enregistrement, mixage, conversion à l'export) et applique les préférences de l'utilisateur ;
2. une **API REST** Express, sans état, qui authentifie chaque requête par JWT ;
3. une **persistance en deux parties** : MongoDB pour les données structurées, le disque du serveur pour les fichiers audio.

```mermaid
flowchart LR
    subgraph NAV["① Navigateur — Angular 22"]
        direction TB
        PAGES["Pages<br/>login · register<br/>tracks · record (lazy) · settings (lazy)"]
        GUARDS["Guards<br/>authGuard<br/>unsavedChangesGuard"]
        SERVICES["Services<br/>AuthService · TrackService · LibraryExportService<br/>PreferencesService · ScreenSizeService · DownloadService<br/>AudioInputService · AudioAnalysisService · NotificationService"]
        AUDIO["Moteur audio<br/>TakeRecorder · MixPlayer<br/>take-graph · renderMix<br/>mp3 / wav-encoder · convertAudio<br/>visualisations (WebGL)"]
        INTER["Intercepteurs HTTP<br/>authInterceptor (+ Bearer)<br/>unauthorizedInterceptor (401)"]
        LS[("localStorage<br/>gpc_token · gpc_preferences<br/>gpc-visual-favorites")]
        MIC(["Micro / interface audio"])

        PAGES --> GUARDS
        PAGES --> SERVICES
        PAGES --> AUDIO
        MIC -- "getUserMedia" --> AUDIO
        SERVICES --> INTER
        SERVICES <--> LS
    end

    PROXY["② Intermédiaire<br/>dev : ng serve, /api → :3000<br/>prod : Caddy (HTTPS) → :3000"]

    subgraph API["③ Serveur — Node.js / Express 5"]
        direction TB
        MW["Middlewares<br/>log HTTP · CORS · express.json"]
        AUTH["Middleware auth<br/>jwt.verify"]
        ROUTES["Routes /api<br/>health · auth · users/me (+ password, email)<br/>tracks · tracks/export"]
        ZIP["Export ZIP<br/>export.js · zip.js<br/>écriture en flux"]
        MULTER["Multer<br/>filtre MIME · 25 Mo max<br/>nom UUID"]
        ERR["Gestionnaire d'erreurs<br/>400 · 403 · 404 · 409 · 413 · 500"]
        MODELS["Modèles Mongoose<br/>User · Track"]
        STATIC["Build Angular<br/>(production, FRONTEND_DIR)"]

        MW --> AUTH --> ROUTES
        MW --> STATIC
        ROUTES --> MULTER
        ROUTES --> MODELS
        ROUTES --> ZIP
        ROUTES -.-> ERR
    end

    subgraph DATA["④ Persistance"]
        direction TB
        MONGO[("MongoDB<br/>users · tracks")]
        DISK[("Disque<br/>data/uploads/*.mp3…<br/>(UPLOADS_DIR)")]
    end

    INTER -- "HTTP JSON / multipart<br/>Authorization: Bearer JWT" --> PROXY
    PROXY --> MW
    MODELS --> MONGO
    MULTER --> DISK
    ROUTES -- "sendFile (flux audio)" --> DISK
    ZIP -- "lecture en flux" --> DISK
```

> Le schéma est écrit en [Mermaid](https://mermaid.js.org/) : GitHub et la plupart des IDE l'affichent directement.

### Légende

| Repère | Bloc | Rôle |
|---|---|---|
| ① | **Navigateur (Angular)** | Interface, gestion de la session, préférences d'affichage, et **tout le traitement audio** : capture, édition, mixage, encodage MP3, conversion MP3/WAV à l'export, analyse de la musique pour les visualisations. Le serveur ne reçoit et n'envoie que des fichiers finis. |
| ② | **Intermédiaire** | En développement, `ng serve` relaie `/api/*` vers `http://localhost:3000` (`proxy.conf.json`). En production, Caddy termine le HTTPS et relaie tout vers Node.js (voir [Mise en production](#mise-en-production)). Dans les deux cas, le frontend appelle des URL relatives, sans souci de CORS. |
| ③ | **API Express** | Point d'entrée unique, sans état : chaque requête privée porte son JWT. L'API valide les entrées, vérifie que la ressource appartient bien à l'utilisateur, puis lit ou écrit les données. Elle construit aussi les archives ZIP d'export, en flux. En production, elle sert aussi les fichiers du build Angular. |
| ④ | **Persistance** | MongoDB conserve les utilisateurs et les **métadonnées** des pistes. Les **octets audio** restent sur le disque, sous un nom aléatoire (UUID) qui n'est jamais exposé au client. |
| `-->` | Flèche pleine | Appel ou flux de données |
| `-.->` | Flèche pointillée | Propagation d'une erreur (`next(error)`) |
| `[( )]` | Cylindre | Stockage persistant |

---

## ① Frontend : `frontend-starter/`

**Technologies** : Angular 22 (composants standalone, Signals, `input()` / `output()`), Angular Material 22 (thème *azure-blue*), RxJS 7, TypeScript 6, `@breezystack/lamejs` (encodeur MP3), Web Audio API, MediaRecorder, WebGL, Butterchurn 2.6 et `interactive-shader-format` 2.8 (visualisations).

### Pages et routage (`routes.ts`)

| Route | Composant | Protection | Rôle |
|---|---|---|---|
| `/login`, `/register` | `LoginPageComponent`, `RegisterPageComponent` | — | Formulaires réactifs d'authentification |
| `/profile` | — | — | Ancienne page Profil, remplacée par les Paramètres : redirige vers `/settings` |
| `/tracks` | `TracksPageComponent` | `authGuard` | Bibliothèque paginée, import avec progression, lecture, suppression, export (une piste, une sélection ou tout en ZIP), visualisations audio |
| `/record` | `RecorderPageComponent` (**chargé à la demande**) | `authGuard` + `unsavedChangesGuard` | Enregistreur multipiste. L'encodeur MP3 n'est téléchargé que si l'utilisateur ouvre cette page. |
| `/settings` | `SettingsPageComponent` (**chargé à la demande**) | `authGuard` | Apparence, préférences de la bibliothèque, compte (nom, email, mot de passe), export de toutes les données, suppression du compte |

Composants réutilisables : `TrackCardComponent` (une piste, ses actions et sa case de sélection), `TakeEditorComponent` (réglages d'une prise, composant de présentation pur), `WaveformComponent` (forme d'onde), `ConfirmDialogComponent` (dialogue Material), `ExportDialogComponent` (export d'une piste), `LibraryExportStatusComponent` (progression d'une archive ZIP), `AccountSettingsComponent` et `DeleteAccountComponent` (sections du compte), `FormStatusComponent` (message de résultat d'un formulaire), `ShaderBackgroundComponent` (visualisations audio de la bibliothèque).

### Couche « shared »

| Dossier | Contenu | Rôle |
|---|---|---|
| `services/` | `AuthService`, `TrackService`, `LibraryExportService`, `PreferencesService`, `ScreenSizeService`, `DownloadService`, `AudioInputService`, `AudioAnalysisService`, `NotificationService` | Seuls points d'accès à `HttpClient`, au `localStorage`, à la taille de l'écran, aux téléchargements, au micro, à l'analyse de la musique jouée et aux notifications : les composants n'appellent jamais l'API directement. |
| `interceptors/` | `authInterceptor`, `unauthorizedInterceptor` | Ajoute `Authorization: Bearer <token>` à chaque requête. Sur une réponse 401 (hors `/api/auth/*`), déconnecte l'utilisateur et le renvoie vers `/login`. |
| `guards/` | `authGuard`, `unsavedChangesGuard` | Bloque les pages privées sans token. Demande une confirmation avant de quitter un enregistrement non sauvegardé. |
| `audio/` | voir ci-dessous | Moteur audio de l'enregistreur et de l'export, moteurs de visualisation, sans dépendance à Angular hormis les Signals |
| `models/`, `validators/`, `pipes/`, `utils/` | Types et états (upload, export, formulaires, préférences), validation des fichiers (format, 25 Mo), affichage des tailles, messages d'erreur HTTP, progression des transferts, formats audio et noms de fichiers sûrs | Logique pure, testée isolément |
| `testing/` | `fake-media-recorder`, `fake-web-audio` | Doublures de test pour les API navigateur absentes de jsdom |

**Gestion d'état** : pas de store global. L'état vit dans des **Signals** (`currentUser`, `token`, `isAuthenticated` calculé, `preferences`, état de l'export ZIP). Le JWT et les préférences sont conservés dans `localStorage` pour survivre à un rechargement de la page. Au démarrage, `AppComponent` recharge le profil (`restoreProfile()`), sans écraser un profil plus récent arrivé entre-temps.

**Upload avec progression** : `provideHttpClient(withXhr())` remet le backend XMLHttpRequest, car `fetch` (utilisé par défaut depuis Angular 22) ne sait pas signaler la progression d'un envoi.

**Lecture et téléchargement authentifiés** : une balise `<audio src>` ou `<a href>` ne peut pas envoyer d'en-tête `Authorization`. `TrackService.audio()`, `download()` et `exportArchive()` téléchargent donc le fichier en `Blob` via `HttpClient`, avec la progression du téléchargement pour les exports. Le fichier est ensuite lu à partir d'une URL d'objet locale, ou proposé à l'enregistrement par `DownloadService` (lien `<a download>` temporaire).

### Moteur audio de l'enregistreur (`shared/audio/`)

```mermaid
flowchart LR
    MIC(["Micro"]) -->|MediaStream| REC["TakeRecorder<br/>MediaRecorder<br/>WebM/Opus ou MP4"]
    REC -->|decodeAudioData| TAKE["Take<br/>AudioBuffer PCM<br/>+ réglages"]
    TAKE --> GRAPH["take-graph<br/>source → filtre → distorsion<br/>→ volume → écho / réverb"]
    GRAPH -->|AudioContext| LIVE["MixPlayer<br/>écoute en direct"]
    GRAPH -->|OfflineAudioContext| MIX["renderMix<br/>stéréo 44,1 kHz"]
    MIX --> ENC["encodeMp3<br/>lamejs · 192 kbit/s<br/>encodage par tranches"]
    ENC -->|"Blob MP3 → POST /api/tracks"| API[("API")]
```

| Module | Rôle |
|---|---|
| `take-recorder.ts` | Capture avec `MediaRecorder` (pause et reprise sans silence). Le navigateur choisit le premier format qu'il sait produire. |
| `take-graph.ts` | Construit le circuit Web Audio d'une prise. **La même fonction** sert à l'écoute et au rendu : ce qu'on entend dans l'éditeur est exactement ce qui sera enregistré. |
| `take-timing.ts` | Calculs de temps purs (coupe, boucle, décalage, durée du morceau), testables sans Web Audio. |
| `mix-player.ts` | Lecture synchronisée de toutes les prises, avec pause, reprise et changement de réglage pendant la lecture. |
| `render-mix.ts` | Mixage hors ligne (`OfflineAudioContext`), aussi rapide que possible et sans haut-parleur. |
| `mp3-encoder.ts` | Encodage MP3 avec lamejs, découpé en tranches (`setTimeout(0)`) pour garder l'interface réactive et faire avancer la barre de progression. |
| `waveform-peaks.ts` | Réduit un son à quelques centaines de pics pour dessiner la forme d'onde. |
| `wav-encoder.ts` | Encodage WAV 16 bits (RIFF/WAVE), lui aussi découpé en tranches. |
| `convert-audio.ts` | Conversion d'un fichier existant en MP3 ou en WAV : décodage (`OfflineAudioContext`, 44,1 kHz), puis l'un des deux encodeurs. Utilisée par l'export. |
| `audio-converter.ts` | Jeton d'injection `AUDIO_CONVERTER` : il charge `convert-audio.ts` (et lamejs) **à la demande**, et se remplace facilement dans les tests. |

Tout l'audio reste dans le navigateur jusqu'à la sauvegarde. Le MP3 produit passe par **la même route** que l'import manuel (`POST /api/tracks`), si bien que l'enregistreur n'a demandé aucune modification du backend.

### Export

```mermaid
flowchart LR
    subgraph UNE["Une piste — ExportDialogComponent"]
        direction LR
        DL["TrackService.download()<br/>GET /api/tracks/:id/audio<br/>progression"] --> CHOIX{"Format ?"}
        CHOIX -->|origine| SAVE1["DownloadService.save()"]
        CHOIX -->|MP3 / WAV| CONV["AUDIO_CONVERTER<br/>décodage → encodage<br/>(chargé à la demande)"] --> SAVE1
    end
    subgraph PLUSIEURS["Sélection ou tout — LibraryExportService"]
        direction LR
        REQ["TrackService.exportArchive(ids?)<br/>GET /api/tracks/export?ids=…"] --> SRV["Serveur : archive ZIP<br/>construite en flux"] --> SAVE2["DownloadService.save()<br/>nom lu dans Content-Disposition"]
    end
```

- **Une piste** : la boîte de dialogue télécharge le fichier d'origine, le convertit si besoin dans le navigateur, puis le propose à l'enregistrement. Un `AbortController` interrompt la conversion si l'utilisateur annule.
- **Plusieurs pistes** : l'archive est construite **par le serveur**, qui a déjà les fichiers sur son disque. `LibraryExportService` est un service racine : l'export continue si l'utilisateur change de page, et la bibliothèque comme les Paramètres affichent le même état (`LibraryExportStatusComponent`).
- La sélection de pistes (un `Set` d'identifiants dans un Signal) est conservée d'une page à l'autre de la bibliothèque.

### Thèmes et préférences

`PreferencesService` lit et enregistre les préférences dans `localStorage` (clé `gpc_preferences`). Une valeur inconnue ou corrompue est remplacée par sa valeur par défaut. Il applique l'apparence par **trois attributs sur `<html>`** :

| Attribut | Valeurs | Effet |
|---|---|---|
| `data-theme` | `light`, `dark` | Le mode « selon le système » est résolu par `matchMedia('(prefers-color-scheme: dark)')`, et suivi en direct. |
| `data-accent` | `green`, `blue`, `violet`, `copper` | Couleur principale |
| `data-text-size` | `normal`, `large`, `larger` | Taille de base du texte (100 %, 112,5 %, 125 %) : toute l'interface est en `rem` |

Toutes les couleurs des feuilles de style sont des **variables CSS** (`--gpc-bg`, `--gpc-surface`, `--gpc-text`, `--gpc-accent`…), définies dans `src/styles.css` et redéfinies selon ces attributs. Les teintes dérivées de l'accent sont calculées par `color-mix()` : une seule couleur suffit pour définir un accent, en thème clair comme sombre. Les composants Angular Material (dialogues, barres de progression) reçoivent les mêmes jetons, et la forme d'onde lit les siens sur le `<canvas>`.

Pour éviter un « flash » de thème clair au chargement, un court script dans `src/index.html` pose ces attributs **avant** le démarrage d'Angular. Les autres préférences (pistes par page, format d'export, fond animé) sont lues par les composants concernés.

### Pagination adaptée à l'écran

Par défaut, la préférence « pistes par page » vaut `auto`. `ScreenSizeService` classe l'écran en trois tailles grâce à deux requêtes `matchMedia`, qui ne préviennent qu'au franchissement d'un seuil, contrairement à l'événement `resize` :

| Taille | Requête | Pistes par page (`AUTO_TRACKS_PER_PAGE`) |
|---|---|---|
| `small` | `(max-width: 720px)`, même seuil que la mise en page sur une colonne | 4 |
| `medium` | ni l'une ni l'autre | 6 |
| `large` | `(min-width: 1440px)` | 10 |

Sur ordinateur, la bibliothèque affiche deux colonnes : des nombres pairs remplissent chaque ligne. `TracksPageComponent` calcule la taille de page (`resolveTracksPerPage(préférence, taille d'écran)`). Un `effect()` recharge la liste quand cette taille change : téléphone tourné, fenêtre redimensionnée ou préférence modifiée. La page est alors recalculée pour que **la première piste affichée reste visible** : `page = ⌊(page − 1) × ancienne taille ÷ nouvelle taille⌋ + 1`. La pagination reste faite par le serveur (`?page=…&limit=…`), qui plafonne toujours `limit` à 20.

### Visualisations audio

La bibliothèque affiche des visuels WebGL qui réagissent à la piste en cours de lecture. Le détail (catalogue, réglages, licences, vérifications) est dans [`frontend-starter/VISUALIZERS.md`](frontend-starter/VISUALIZERS.md).

```mermaid
flowchart LR
    PLAYER(["Élément audio du lecteur"]) -->|MediaElementSource| ANA["AudioAnalysisService<br/>AnalyserNode · FFT 2048<br/>énergie, graves, médiums, aigus, attaques"]
    ANA -->|son| HP(["Haut-parleurs"])
    ANA -->|mesures| SLOT["ShaderBackgroundComponent<br/>RendererSlot · boucle ≤ 60 im/s"]
    SLOT --> R1["Fond réactif<br/>shader GLSL"]
    SLOT --> R2["Butterchurn<br/>17 presets MilkDrop"]
    SLOT --> R3["ISF<br/>8 shaders du projet"]
```

| Élément | Rôle |
|---|---|
| `AudioAnalysisService` | Fourni par la page de la bibliothèque, avec son propre `AudioContext`, distinct de celui de l'enregistreur. Il fait passer le son de l'élément `<audio>` du lecteur par un analyseur, qui le transmet ensuite aux haut-parleurs : la musique n'est jouée qu'une fois. Il calcule à chaque image l'énergie et trois bandes de fréquences, lissées dans le temps. |
| `audio-features.ts`, `audio-reaction.ts`, `reactive-mapping.ts` | Calculs purs : bandes de fréquences, détection des attaques (flux spectral), références qui s'adaptent au volume du morceau, réglage de sensibilité. |
| `reactive-renderer.ts`, `butterchurn-renderer.ts`, `isf-renderer.ts` | Les trois moteurs, derrière une même interface `VisualRenderer` (`resize`, `render`, `destroy`). Butterchurn et ISF sont chargés **à la demande** (`import()` dynamique), et leurs presets sont des fichiers locaux (`public/visualizers/`), lus seulement quand on les choisit. |
| `renderer-slot.ts` | Garde un seul moteur actif. Un moteur dont le chargement se termine après un nouveau choix est détruit aussitôt. |
| `visual-catalog.ts` | Catalogue des 25 visuels (nom, moteur, ambiance, aperçu) et lecture des favoris enregistrés. |

La boucle de rendu tourne **hors de la zone Angular** (`runOutsideAngular`), pour ne pas déclencher de détection de changements à chaque image. Elle est limitée à environ 60 images par seconde, à une densité de 1,5 pixel par pixel CSS et à 2 millions de pixels. Elle s'arrête quand l'onglet est masqué ou que le visuel sort de l'écran. Les visuels sont coupés si l'utilisateur a demandé à réduire les animations (`prefers-reduced-motion`). Si le contexte WebGL est perdu ou qu'un moteur ne se charge pas, la musique continue et un bouton **Réessayer** est proposé.

Le choix « visuels actifs ou suspendus » est une préférence enregistrée (`PreferencesService`), modifiable depuis la bibliothèque ou les Paramètres. Les favoris du catalogue sont conservés dans `localStorage` (clé `gpc-visual-favorites`). Le mode, l'intensité et la sensibilité reviennent à leur valeur par défaut à chaque visite.

---

## ③ Backend : `backend/`

**Technologies** : Node.js ≥ 22.12 (modules ES, `--env-file`), Express 5, Mongoose 9, Multer 2, jsonwebtoken, bcryptjs, cors.

| Fichier | Rôle |
|---|---|
| `src/server.js` | Point d'entrée : appelle `startServer()` et sort avec le code 1 en cas d'échec. |
| `src/startup.js` | Se connecte à MongoDB **avant** d'ouvrir le port, crée le compte de démonstration s'il est absent, puis démarre l'écoute. Les options (URI, port) sont injectables pour les tests. |
| `src/app.js` | `createApp()` construit l'application Express **sans ouvrir de port ni de connexion**. Elle est donc testable directement. Le dossier des fichiers audio (`UPLOADS_DIR`) est configurable, et, si `FRONTEND_DIR` est défini, l'application sert aussi le build Angular après les routes de l'API. |
| `src/models/User.js` | Schéma utilisateur. Le mot de passe est un champ virtuel, haché par bcrypt dans un hook `pre('validate')` ; `setPassword()` hache un nouveau mot de passe. `passwordHash` est en `select: false`. |
| `src/models/Track.js` | Métadonnées d'une piste (`ownerId`, titre, nom d'origine, type MIME, taille). `storedName` est masqué. Un index `{ownerId, createdAt}` sert la liste triée. |
| `src/pagination.js` | Validation stricte de `page` et `limit` (entiers sûrs, normalisation, plafond à 20), effectuée avant toute requête MongoDB. |
| `src/export.js` | Préparation de l'export : validation de `?ids=`, noms de fichiers sûrs et uniques, extension, manifeste CSV (protégé contre l'injection de formules). Fonctions pures. |
| `src/zip.js` | Écriture d'une archive ZIP **en flux**, sans dépendance : fichiers rangés sans compression (les formats audio sont déjà compressés), taille exacte calculable à l'avance, CRC-32 par `zlib.crc32`, respect de la contre-pression, arrêt propre si le client ferme la connexion. |

### Chaîne de traitement d'une requête

```
requête → journal HTTP → CORS → express.json → [auth JWT] → [multer] → route → réponse
                                                                          ↘ erreur → gestionnaire central (400 / 404 / 500)
```

En production (`FRONTEND_DIR` défini), une requête qui ne correspond à aucune route de l'API est ensuite servie par le build Angular : un fichier existant est envoyé tel quel, et une URL de l'application (`/tracks`, `/record`…) reçoit `index.html`, pour qu'un rechargement de page fonctionne. Les URL `/api/*` inconnues et les fichiers absents gardent leur `404`.

### Export d'une archive ZIP

`GET /api/tracks/export` ne charge jamais l'archive en mémoire :

1. les pistes demandées sont lues dans MongoDB (filtrées sur `ownerId`), puis la taille de chaque fichier sur le disque ;
2. la **taille exacte** de l'archive est calculée (`zipSize`) et envoyée dans `Content-Length` : le navigateur affiche une vraie progression ;
3. chaque fichier est lu une première fois pour calculer son CRC-32, puis une seconde fois pour être envoyé ; la seconde lecture profite du cache disque du système ;
4. le répertoire central et le manifeste `bibliotheque.csv` terminent l'archive.

Un fichier absent du disque est sauté et signalé (manifeste, en-tête `X-Missing-Tracks`). Une erreur pendant l'envoi coupe la connexion, pour que le client ne reçoive pas une archive tronquée qu'il croirait valide.

### Modèle de données

```mermaid
erDiagram
    USER ||--o{ TRACK : "possède"
    USER {
        ObjectId _id
        string name "min 2 caractères"
        string email "unique, minuscules"
        string passwordHash "bcrypt, jamais renvoyé"
        date createdAt
    }
    TRACK {
        ObjectId _id
        ObjectId ownerId "index"
        string title
        string originalName
        string storedName "UUID sur disque, jamais renvoyé"
        string mimeType "mp3, wav, ogg, m4a"
        number size "25 Mo max"
        date createdAt
    }
```

### Sécurité

- **Mots de passe** hachés avec bcrypt (coût 10), jamais renvoyés ni journalisés.
- **JWT** signé (`sub`, `email`), valable 2 h, vérifié sur chaque route privée.
- **Isolation des données** : chaque requête sur une piste filtre sur `ownerId = req.auth.sub`. La piste d'un autre utilisateur répond 404, sans révéler qu'elle existe ; dans un export, son identifiant est simplement ignoré.
- **Opérations sensibles du compte** (mot de passe, email, suppression) : le mot de passe actuel est exigé. Une erreur répond `403`, et non `401` qui fermerait la session côté client.
- **Suppression du compte** : les métadonnées sont effacées avant les fichiers, si bien qu'aucune route ne peut plus servir ces fichiers, même si leur effacement échoue ensuite.
- **Exports** : noms de fichiers assainis (pas de chemin, pas de nom réservé Windows), cellules CSV commençant par `=`, `+`, `-` ou `@` neutralisées pour les tableurs.
- **Uploads** : liste blanche de types MIME, taille limitée à 25 Mo, nom de stockage aléatoire (aucune traversée de chemin possible). Le fichier est supprimé si l'écriture dans MongoDB échoue.
- **Journaux** : aucun token ni mot de passe dans les logs.

---

## ④ Persistance

| Donnée | Stockage | Raison |
|---|---|---|
| Utilisateurs, métadonnées des pistes | MongoDB (local ou Atlas) via Mongoose | Requêtes, index, pagination, validation par schéma |
| Contenu audio | Disque du serveur, `backend/data/uploads/` (ou le dossier indiqué par `UPLOADS_DIR`) | Fichiers volumineux, servis en flux par `res.sendFile` |

---

## Mise en production

En production, **un seul processus Node.js** sert l'API et le frontend : le navigateur charge le site et appelle `/api/*` sur la même adresse, comme avec le proxy de développement.

```
Navigateur ──HTTPS──▶ Caddy :443 ──▶ Node.js :3000 ──┬──▶ build Angular     (FRONTEND_DIR)
                                                      ├──▶ API /api/*  ──▶ MongoDB Atlas
                                                      └──▶ fichiers audio   (UPLOADS_DIR)
```

| Élément | Rôle |
|---|---|
| [`deploy/install.sh`](deploy/install.sh) | Installe tout sur une VM Ubuntu (Oracle Cloud *Always Free*) : Node.js, Caddy, pare-feu, build du frontend, secret JWT aléatoire. Relancé après un `git pull`, il met le site à jour. |
| [`deploy/Caddyfile`](deploy/Caddyfile) | Caddy obtient et renouvelle le certificat HTTPS (Let's Encrypt), redirige HTTP vers HTTPS et relaie tout vers Node.js. Le HTTPS est indispensable : sans lui, le navigateur refuse l'accès au micro. |
| [`deploy/gpc-api.service`](deploy/gpc-api.service) | Service systemd : démarrage avec la VM, redémarrage automatique, `NODE_ENV=production`, écriture limitée à `backend/data/`. |
| [`Dockerfile`](Dockerfile) | Variante en conteneur : une seule image (build Angular + API), pour un hébergeur qui fournit déjà le HTTPS. |

La marche à suivre complète est dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md).

---

## Tests

```mermaid
flowchart TB
    E2E["Bout en bout — Playwright<br/>Chromium · Firefox · WebKit<br/>vrai backend + MongoDB en mémoire<br/>faux micro"]
    INT["Intégration backend — node:test<br/>HTTP réel + mongodb-memory-server"]
    UNIT_F["Unitaires frontend — Vitest + jsdom<br/>HttpTestingController · fausses Web Audio / MediaRecorder"]
    UNIT_B["Unitaires backend — node:test<br/>modèles · pagination · export · ZIP · configuration"]
    E2E --- INT --- UNIT_F --- UNIT_B
```

| Niveau | Outil | Emplacement |
|---|---|---|
| Unitaires et composants frontend | Vitest 4, jsdom | `frontend-starter/src/**/*.spec.ts` |
| Unitaires backend | `node:test` | `backend/test/unit/` |
| Intégration backend | `node:test`, mongodb-memory-server | `backend/test/integration/` |
| Bout en bout | Playwright 1.65 | `e2e/tests/` |

Le lanceur `e2e/run-e2e.mjs` fait un relevé de l'état de la machine, installe tout dans un dossier temporaire, démarre MongoDB en mémoire, le backend et un serveur web sur des ports libres, puis exécute Playwright. Il supprime ensuite le dossier temporaire et vérifie que la machine est revenue exactement à son état initial.

---

## Choix d'architecture

| Choix | Justification |
|---|---|
| Traitement audio côté client | Aucune charge CPU sur le serveur, aucun aller-retour pendant l'édition. Le backend reste un simple stockage générique. |
| Fichiers sur disque, métadonnées dans MongoDB | Évite de stocker des binaires volumineux dans la base, tout en gardant les requêtes et la pagination dans MongoDB. |
| API sans état (JWT) | Pas de session serveur à gérer. Le frontend et l'API peuvent être déployés séparément. |
| `createApp()` séparé de `startServer()` | Permet de tester l'application Express sans réseau ni base réelle. |
| Page `/record` chargée à la demande | L'encodeur MP3 et le moteur audio ne pèsent pas sur le chargement initial de l'application. |
| Moteurs de visualisation chargés à la demande | Butterchurn, ISF et leurs presets ne sont téléchargés que si l'utilisateur les choisit : le fond réactif, affiché par défaut, ne demande aucune bibliothèque. |
| L'API sert aussi le frontend en production | Une seule adresse, donc pas de CORS ni de second serveur à configurer. Caddy n'a qu'à terminer le HTTPS. |
| Signals plutôt qu'un store | L'état partagé de l'application est réduit (utilisateur, token, préférences, export en cours) : un store global n'apporterait que de la complexité. |
| Archive ZIP construite par le serveur, conversion faite par le navigateur | Le serveur a déjà tous les fichiers : il les assemble en flux, sans les renvoyer un par un au navigateur. La conversion, elle, demande du calcul : elle reste chez le client, comme le reste du traitement audio. |
| ZIP écrit « à la main » plutôt qu'avec une bibliothèque | Une centaine de lignes testées suffisent pour le cas utile (fichiers déjà compressés, sans ZIP64), sans dépendance de plus à maintenir et à auditer. |
| Préférences dans `localStorage` | Application immédiate, y compris sur les pages publiques, sans requête ni changement de schéma. Contrepartie : elles ne suivent pas le compte d'un appareil à l'autre (voir [`docs/LIMITES.md`](docs/LIMITES.md)). |
| Thèmes par variables CSS | Un seul jeu de feuilles de style pour tous les thèmes et accents. Un nouveau thème ne demande que de nouvelles valeurs, sans toucher aux composants. |
