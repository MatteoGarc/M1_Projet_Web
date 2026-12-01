# Architecture de Guitar Practice Cloud

Ce document décrit l'organisation technique du projet : les blocs qui le composent, leurs échanges et les technologies utilisées.
Pour la présentation générale et l'équipe, voir le [`README.md`](README.md). Pour le détail des routes, voir [`API_CONTRACT.md`](API_CONTRACT.md). Les limites de cette architecture et les pistes d'évolution sont dans [`docs/LIMITES.md`](docs/LIMITES.md), et sa mise en production dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md).

## Vue d'ensemble

L'application suit une architecture **client / serveur en trois couches** :

1. un **client riche** Angular, qui exécute tout le traitement audio dans le navigateur ;
2. une **API REST** Express, sans état, qui authentifie chaque requête par JWT ;
3. une **persistance en deux parties** : MongoDB pour les données structurées, le disque du serveur pour les fichiers audio.

```mermaid
flowchart LR
    subgraph NAV["① Navigateur — Angular 22"]
        direction TB
        PAGES["Pages<br/>login · register · profile<br/>tracks · record (lazy)"]
        GUARDS["Guards<br/>authGuard<br/>unsavedChangesGuard"]
        SERVICES["Services<br/>AuthService · TrackService<br/>AudioInputService · NotificationService"]
        AUDIO["Moteur audio<br/>TakeRecorder · MixPlayer<br/>take-graph · renderMix<br/>mp3-encoder (lamejs)"]
        INTER["Intercepteurs HTTP<br/>authInterceptor (+ Bearer)<br/>unauthorizedInterceptor (401)"]
        LS[("localStorage<br/>gpc_token")]
        MIC(["Micro / interface audio"])

        PAGES --> GUARDS
        PAGES --> SERVICES
        PAGES --> AUDIO
        MIC -- "getUserMedia" --> AUDIO
        SERVICES --> INTER
        SERVICES <--> LS
    end

    PROXY["② Proxy de dev<br/>ng serve<br/>/api → :3000"]

    subgraph API["③ Serveur — Node.js / Express 5"]
        direction TB
        MW["Middlewares<br/>log HTTP · CORS · express.json"]
        AUTH["Middleware auth<br/>jwt.verify"]
        ROUTES["Routes /api<br/>health · auth · users/me · tracks"]
        MULTER["Multer<br/>filtre MIME · 25 Mo max<br/>nom UUID"]
        ERR["Gestionnaire d'erreurs<br/>400 · 404 · 500"]
        MODELS["Modèles Mongoose<br/>User · Track"]

        MW --> AUTH --> ROUTES
        ROUTES --> MULTER
        ROUTES --> MODELS
        ROUTES -.-> ERR
    end

    subgraph DATA["④ Persistance"]
        direction TB
        MONGO[("MongoDB<br/>users · tracks")]
        DISK[("Disque<br/>data/uploads/*.mp3…")]
    end

    INTER -- "HTTP JSON / multipart<br/>Authorization: Bearer JWT" --> PROXY
    PROXY --> MW
    MODELS --> MONGO
    MULTER --> DISK
    ROUTES -- "sendFile (flux audio)" --> DISK
```

> Le schéma est écrit en [Mermaid](https://mermaid.js.org/) : GitHub et la plupart des IDE l'affichent directement.

### Légende

| Repère | Bloc | Rôle |
|---|---|---|
| ① | **Navigateur (Angular)** | Interface, gestion de la session, et **tout le traitement audio** : capture, édition, mixage et encodage MP3. Le serveur ne reçoit que le fichier final. |
| ② | **Proxy de développement** | `ng serve` relaie `/api/*` vers `http://localhost:3000` (`proxy.conf.json`). Le frontend appelle donc des URL relatives, sans souci de CORS en développement. |
| ③ | **API Express** | Point d'entrée unique, sans état : chaque requête privée porte son JWT. L'API valide les entrées, vérifie que la ressource appartient bien à l'utilisateur, puis lit ou écrit les données. |
| ④ | **Persistance** | MongoDB conserve les utilisateurs et les **métadonnées** des pistes. Les **octets audio** restent sur le disque, sous un nom aléatoire (UUID) qui n'est jamais exposé au client. |
| `-->` | Flèche pleine | Appel ou flux de données |
| `-.->` | Flèche pointillée | Propagation d'une erreur (`next(error)`) |
| `[( )]` | Cylindre | Stockage persistant |

---

## ① Frontend : `frontend-starter/`

**Technologies** : Angular 22 (composants standalone, Signals, `input()` / `output()`), Angular Material 22 (thème *azure-blue*), RxJS 7, TypeScript 6, `@breezystack/lamejs` (encodeur MP3), Web Audio API, MediaRecorder, WebGL.

### Pages et routage (`routes.ts`)

| Route | Composant | Protection | Rôle |
|---|---|---|---|
| `/login`, `/register` | `LoginPageComponent`, `RegisterPageComponent` | — | Formulaires réactifs d'authentification |
| `/profile` | `ProfilePageComponent` | `authGuard` | Lecture et modification du nom |
| `/tracks` | `TracksPageComponent` | `authGuard` | Bibliothèque paginée, import avec progression, lecture, suppression |
| `/record` | `RecorderPageComponent` (**chargé à la demande**) | `authGuard` + `unsavedChangesGuard` | Enregistreur multipiste. L'encodeur MP3 n'est téléchargé que si l'utilisateur ouvre cette page. |

Composants réutilisables : `TrackCardComponent` (une piste et son lecteur), `TakeEditorComponent` (réglages d'une prise, composant de présentation pur), `WaveformComponent` (forme d'onde), `ConfirmDialogComponent` (dialogue Material), `ShaderBackgroundComponent` (fond animé).

### Couche « shared »

| Dossier | Contenu | Rôle |
|---|---|---|
| `services/` | `AuthService`, `TrackService`, `AudioInputService`, `NotificationService` | Seuls points d'accès à `HttpClient`, au micro et aux notifications : les composants n'appellent jamais l'API directement. |
| `interceptors/` | `authInterceptor`, `unauthorizedInterceptor` | Ajoute `Authorization: Bearer <token>` à chaque requête. Sur une réponse 401 (hors `/api/auth/*`), déconnecte l'utilisateur et le renvoie vers `/login`. |
| `guards/` | `authGuard`, `unsavedChangesGuard` | Bloque les pages privées sans token. Demande une confirmation avant de quitter un enregistrement non sauvegardé. |
| `audio/` | voir ci-dessous | Moteur audio, sans dépendance à Angular hormis les Signals |
| `models/`, `validators/`, `pipes/`, `utils/` | Types, validation des fichiers (format, 25 Mo), affichage des tailles, messages d'erreur HTTP, état d'upload | Logique pure, testée isolément |
| `testing/` | `fake-media-recorder`, `fake-web-audio` | Doublures de test pour les API navigateur absentes de jsdom |

**Gestion d'état** : pas de store global. L'état vit dans des **Signals** (`currentUser`, `token`, `isAuthenticated` calculé). Le JWT est conservé dans `localStorage` pour survivre à un rechargement de la page.

**Upload avec progression** : `provideHttpClient(withXhr())` remet le backend XMLHttpRequest, car `fetch` (utilisé par défaut depuis Angular 22) ne sait pas signaler la progression d'un envoi.

**Lecture audio authentifiée** : une balise `<audio src>` ne peut pas envoyer d'en-tête `Authorization`. `TrackService.audio()` télécharge donc la piste en `Blob` via `HttpClient`, puis le composant la lit à partir d'une URL d'objet locale.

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

Tout l'audio reste dans le navigateur jusqu'à la sauvegarde. Le MP3 produit passe par **la même route** que l'import manuel (`POST /api/tracks`), si bien que l'enregistreur n'a demandé aucune modification du backend.

### Fond animé WebGL

`ShaderBackgroundComponent` dessine un fragment shader GLSL sur un `<canvas>`, **hors de la zone Angular** (`runOutsideAngular`) pour ne pas déclencher de détection de changements à chaque image. Le rendu est limité à 30 images par seconde et à 2 millions de pixels. L'animation est mise en pause quand l'onglet est masqué, et elle est désactivée si l'utilisateur a demandé à réduire les animations (`prefers-reduced-motion`) ou si le contexte WebGL est perdu.

---

## ③ Backend : `backend/`

**Technologies** : Node.js ≥ 22.12 (modules ES, `--env-file`), Express 5, Mongoose 9, Multer 2, jsonwebtoken, bcryptjs, cors.

| Fichier | Rôle |
|---|---|
| `src/server.js` | Point d'entrée : appelle `startServer()` et sort avec le code 1 en cas d'échec. |
| `src/startup.js` | Se connecte à MongoDB **avant** d'ouvrir le port, crée le compte de démonstration s'il est absent, puis démarre l'écoute. Les options (URI, port) sont injectables pour les tests. |
| `src/app.js` | `createApp()` construit l'application Express **sans ouvrir de port ni de connexion**. Elle est donc testable directement. |
| `src/models/User.js` | Schéma utilisateur. Le mot de passe est un champ virtuel, haché par bcrypt dans un hook `pre('validate')`. `passwordHash` est en `select: false`. |
| `src/models/Track.js` | Métadonnées d'une piste (`ownerId`, titre, nom d'origine, type MIME, taille). `storedName` est masqué. Un index `{ownerId, createdAt}` sert la liste triée. |
| `src/pagination.js` | Validation stricte de `page` et `limit` (entiers sûrs, normalisation, plafond à 20), effectuée avant toute requête MongoDB. |

### Chaîne de traitement d'une requête

```
requête → journal HTTP → CORS → express.json → [auth JWT] → [multer] → route → réponse
                                                                          ↘ erreur → gestionnaire central (400 / 404 / 500)
```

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
- **Isolation des données** : chaque requête sur une piste filtre sur `ownerId = req.auth.sub`. La piste d'un autre utilisateur répond 404, sans révéler qu'elle existe.
- **Uploads** : liste blanche de types MIME, taille limitée à 25 Mo, nom de stockage aléatoire (aucune traversée de chemin possible). Le fichier est supprimé si l'écriture dans MongoDB échoue.
- **Journaux** : aucun token ni mot de passe dans les logs.

---

## ④ Persistance

| Donnée | Stockage | Raison |
|---|---|---|
| Utilisateurs, métadonnées des pistes | MongoDB (local ou Atlas) via Mongoose | Requêtes, index, pagination, validation par schéma |
| Contenu audio | Disque du serveur, `backend/data/uploads/` | Fichiers volumineux, servis en flux par `res.sendFile` |

---

## Tests

```mermaid
flowchart TB
    E2E["Bout en bout — Playwright<br/>Chromium · Firefox · WebKit<br/>vrai backend + MongoDB en mémoire<br/>faux micro"]
    INT["Intégration backend — node:test<br/>HTTP réel + mongodb-memory-server"]
    UNIT_F["Unitaires frontend — Vitest + jsdom<br/>HttpTestingController · fausses Web Audio / MediaRecorder"]
    UNIT_B["Unitaires backend — node:test<br/>modèles · pagination · configuration"]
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
| Signals plutôt qu'un store | L'état partagé de l'application est réduit (utilisateur et token) : un store global n'apporterait que de la complexité. |
