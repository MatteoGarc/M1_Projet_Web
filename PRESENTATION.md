# Guitar Practice Cloud

**Bibliothèque de backing tracks et enregistreur multipiste, directement dans le navigateur.**

🌐 **Version en ligne : <https://gpc-m1.duckdns.org>** (compte de démonstration : `demo@example.com` / `Demo1234!`)

Guitar Practice Cloud permet à un musicien de stocker ses pistes d'accompagnement (MP3, WAV, OGG, M4A), de les écouter depuis n'importe quel poste, et d'enregistrer ses propres morceaux en superposant plusieurs prises (mélodie, puis rythmique, puis voix…). Le mixage final est encodé en MP3 dans le navigateur, puis sauvegardé dans sa bibliothèque. Chaque piste peut ensuite être **exportée** (dans son format d'origine, en MP3 ou en WAV), ou toute la bibliothèque d'un coup dans une archive ZIP. Pendant l'écoute, des **visualisations** réagissent à la musique. L'application se **personnalise** : thème clair ou sombre, couleur d'accent, taille du texte.

![Bibliothèque de pistes](docs/images/02-bibliotheque.png)

| Enregistreur : édition des prises | Export d'une piste en MP3 |
|---|---|
| ![Éditeur de prises](docs/images/06-prises.png) | ![Boîte d'export](docs/images/10-export-piste.png) |
| **Thème sombre, accent violet** | **Paramètres** |
| ![Bibliothèque en thème sombre](docs/images/14-theme-sombre.png) | ![Page Paramètres](docs/images/12-parametres.png) |

---

## Contexte

Projet réalisé dans le cadre du **Master 1 – module de développement Web** (Université Côte d'Azur).
Le sujet, découpé en TP et en « missions », demande de construire une application web complète :

- une **API REST** Node.js / Express avec authentification JWT et persistance MongoDB ;
- un **frontend Angular** consommant cette API (pagination serveur, upload avec progression, lecture audio authentifiée, gestion des erreurs et de la session) ;
- une **fonctionnalité originale** au choix : nous avons choisi l'**enregistreur multipiste** avec effets et export MP3 côté client ;
- une **stratégie de tests** à plusieurs niveaux (unitaires, intégration, bout en bout).

Le contrat HTTP entre le frontend et le backend est décrit dans [`API_CONTRACT.md`](API_CONTRACT.md).

## Équipe

| Membre | Compte GitHub | Contributions principales |
|---|---|---|
| **Pierre Mayer** | [`mp301935`](https://github.com/mp301935) | Code de base, enregistreur MP3 multipiste, correctifs de vulnérabilités, tests E2E Playwright, export et paramètres, pagination adaptée à l'écran, mise en ligne (Docker, Oracle Cloud) |
| **Mattéo Garcin** | [`MatteoGarc`](https://github.com/MatteoGarc) | Initialisation du dépôt, fond animé WebGL (shader), visualisations audio (Butterchurn, ISF), tests du backend |

Le travail suit un flux Git simple : `main` (version rendue), `develop` (intégration), et une branche `feature/*` ou `fix/*` par fonctionnalité, fusionnée par pull request.

## Fonctionnalités

- **Comptes utilisateurs** : inscription, connexion ; nom, email et mot de passe modifiables dans les Paramètres. Mots de passe hachés (bcrypt), session par JWT (2 h).
- **Bibliothèque de pistes** : liste paginée côté serveur, import de fichiers avec barre de progression, lecture, suppression avec confirmation. Chaque utilisateur ne voit que ses propres pistes.
- **Export** :
  - une piste dans son format d'origine, ou convertie **en MP3 ou en WAV directement dans le navigateur** ;
  - une sélection de pistes, ou toute la bibliothèque, dans une **archive ZIP construite en flux par le serveur**, avec un tableau récapitulatif `bibliotheque.csv` ;
  - une progression réelle à chaque étape.
- **Enregistreur multipiste** (`/record`) :
  - choix de l'entrée audio (micro, carte son, interface guitare USB) et vumètre ;
  - enregistrement avec pause et reprise, en écoutant les prises précédentes ;
  - édition de chaque prise : coupe, boucle, décalage, volume, filtre, distorsion, écho, réverbération ;
  - écoute du mixage en direct, puis rendu hors ligne, encodage MP3 (192 kbit/s) et envoi vers la bibliothèque ;
  - protection contre la perte d'un enregistrement non sauvegardé (garde de navigation).
- **Visualisations audio** (bibliothèque) :
  - fond réactif WebGL, 17 presets Butterchurn (MilkDrop) et 8 shaders ISF originaux, qui réagissent à la piste en cours de lecture, sans micro ;
  - réglages d'intensité et de sensibilité, vue immersive en plein écran ;
  - catalogue illustré, filtré par ambiance, avec favoris.
- **Paramètres** :
  - apparence : thème clair, sombre ou selon le système, quatre couleurs d'accent, trois tailles de texte, fond animé ;
  - bibliothèque : pistes par page (automatique selon l'écran : 4 sur un téléphone, 6 sur un écran moyen, 10 sur un grand écran ; ou un nombre fixe), format d'export par défaut ;
  - compte : nom, email et mot de passe, avec confirmation par le mot de passe actuel ;
  - export de toutes ses données, et suppression définitive du compte.
- **Interface** : Angular Material, notifications accessibles, visualisations désactivées si l'utilisateur préfère réduire les animations.
- **Mise en ligne** : image Docker unique (l'API sert aussi le frontend), ou script d'installation sur une VM gratuite Oracle Cloud avec HTTPS automatique.

## Structure du dépôt

```
M1_Projet_Web/
├── backend/            API Express + MongoDB (Mongoose), stockage des fichiers sur disque
├── frontend-starter/   Application Angular 22 (pages, services, moteur audio)
├── e2e/                Tests de bout en bout Playwright et leur lanceur isolé
├── docs/               Guide utilisateur, déploiement, dépannage, limites, captures d'écran
├── deploy/             Installation sur une VM Ubuntu (Oracle Cloud…) : Caddy + HTTPS, service systemd
├── parcours/           Le parcours de développement, étape par étape
├── API_CONTRACT.md     Contrat HTTP de l'API
├── ARCHITECTURE.md     Schéma et description de l'architecture
├── CONTRIBUTING.md     Méthode de travail de l'équipe (Git, PR, conventions)
├── Dockerfile          Image unique (API + frontend) pour l'hébergement
├── PRESENTATION.md     Ce document : présentation technique du projet
└── README.md           Présentation du projet pour le rendu : pourquoi, parties remarquables, problèmes rencontrés
```

## Documentation

| Document | Contenu |
|---|---|
| [`docs/GUIDE_UTILISATEUR.md`](docs/GUIDE_UTILISATEUR.md) | Utilisation de l'application, captures d'écran à l'appui |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Schémas d'architecture, rôle de chaque bloc, technologies, choix techniques |
| [`API_CONTRACT.md`](API_CONTRACT.md) | Toutes les routes de l'API : paramètres, corps, réponses, erreurs |
| [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md) | Variables d'environnement, MongoDB local ou Atlas, hébergement gratuit sur Oracle Cloud, Docker, mise en production |
| [`docs/DEPANNAGE.md`](docs/DEPANNAGE.md) | Problèmes courants et solutions |
| [`docs/LIMITES.md`](docs/LIMITES.md) | Limites connues et pistes d'amélioration |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Branches, commits, pull requests, conventions de code |
| [`frontend-starter/README.md`](frontend-starter/README.md) | Commandes et organisation du frontend |
| [`frontend-starter/VISUALIZERS.md`](frontend-starter/VISUALIZERS.md) | Fonctionnement des visualisations audio, catalogue et licences |
| [`backend/TESTING.md`](backend/TESTING.md) · [`e2e/README.md`](e2e/README.md) | Détail des tests du backend et des tests de bout en bout |

## Démarrage rapide

**Prérequis** : Node.js ≥ 22.12 et une base MongoDB, locale ou sur MongoDB Atlas (voir [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md#mongodb)).

### 1. Backend

```bash
cd backend
npm ci
cp .env.example .env      # PowerShell : Copy-Item .env.example .env
                          # puis renseigner MONGODB_URI et JWT_SECRET dans .env
npm start                 # API sur http://localhost:3000
```

Au premier démarrage, un compte de démonstration est créé : `demo@example.com` / `Demo1234!`. La page de connexion propose déjà son email, mais le mot de passe doit être saisi.

### 2. Frontend

```bash
cd frontend-starter
npm ci
npm start                 # http://localhost:4200, /api est relayé vers le port 3000
```

En cas de problème au démarrage, consultez [`docs/DEPANNAGE.md`](docs/DEPANNAGE.md).

## Tests

| Type | Commande | Ce qui est testé |
|---|---|---|
| Frontend : unitaires et composants | `cd frontend-starter && npm test` | Services, guards, intercepteurs, validateurs, moteur audio (Web Audio simulé), chaque page avec un faux backend (`HttpTestingController`) |
| Backend : unitaires et intégration | `cd backend && npm test` | Modèles, pagination, routes et contrat de l'API sur un MongoDB éphémère |
| Bout en bout | `node e2e/run-e2e.mjs` | Parcours complets dans Chromium, Firefox et WebKit, avec le vrai backend et MongoDB |

Les tests de bout en bout installent tout ce dont ils ont besoin (navigateurs, MongoDB, bibliothèques) dans un dossier temporaire, le suppriment à la fin, puis vérifient que le PC est revenu exactement à son état initial.
Détails : [`e2e/README.md`](e2e/README.md) et [`backend/TESTING.md`](backend/TESTING.md).

## Technologies

| Couche | Technologies |
|---|---|
| Frontend | Angular 22 (composants standalone, Signals), Angular Material, RxJS, Web Audio API, MediaRecorder, WebGL, lamejs, Butterchurn, interactive-shader-format |
| Backend | Node.js 22+, Express 5, Mongoose 9, Multer, JSON Web Token, bcryptjs |
| Données | MongoDB (utilisateurs et métadonnées), système de fichiers (contenu audio) |
| Tests | Vitest + jsdom, `node:test` + mongodb-memory-server, Playwright |
| Hébergement | Docker, Caddy (HTTPS Let's Encrypt), systemd, Oracle Cloud *Always Free* |
