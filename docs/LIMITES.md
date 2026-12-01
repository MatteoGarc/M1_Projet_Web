# Limites connues et pistes d'amélioration

Ce document recense honnêtement ce que le projet ne fait pas, ou fait imparfaitement, dans son état actuel. Chaque point indique **pourquoi c'est un problème** et **comment l'améliorer**.

Gravité : 🔴 à traiter avant toute mise en production · 🟠 gênant · 🟢 mineur ou confort.

**Sommaire** : [Sécurité](#sécurité) · [Données et robustesse](#données-et-robustesse) · [Fonctionnalités](#fonctionnalités) · [Compatibilité navigateurs](#compatibilité-navigateurs) · [Tests et outillage](#tests-et-outillage)

---

## Sécurité

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🔴 | **Compte de démonstration créé à chaque démarrage** (`demo@example.com` / `Demo1234!`, dans `startup.js`) | Ses identifiants sont publics : sur un serveur en ligne, n'importe qui peut se connecter avec. | Ne le créer qu'en développement (par exemple avec une variable `SEED_DEMO=true`). |
| 🔴 | **Secret JWT par défaut** : sans `JWT_SECRET`, le backend signe les tokens avec `"tp1-development-secret"` | Ce secret est écrit dans le code public : on peut fabriquer un token valide pour n'importe quel utilisateur. `npm run start:local` démarre sans fichier `.env` et y est donc exposé. | Refuser de démarrer sans `JWT_SECRET`, comme c'est déjà le cas sans `MONGODB_URI`. |
| 🟠 | **Token stocké dans `localStorage`** | Une faille XSS permettrait de le lire et de l'envoyer ailleurs. Angular échappe les templates par défaut, ce qui limite le risque sans l'annuler. | Cookie `HttpOnly` + `Secure` + `SameSite`, avec une protection CSRF. |
| 🟠 | **Pas de limitation de débit** sur `/api/auth/login` et `/api/auth/register` | Les mots de passe peuvent être essayés en masse (force brute), et des comptes créés en masse. | `express-rate-limit` sur les routes d'authentification. |
| 🟠 | **CORS ouvert à toutes les origines** (`app.use(cors())`) | N'importe quel site peut appeler l'API depuis un navigateur. Comme le token voyage dans un en-tête et non dans un cookie, le risque reste limité. | Restreindre `origin` au domaine du frontend. |
| 🟠 | **Type de fichier déclaré, pas vérifié** | Le backend se fie au type MIME annoncé par le client. Un fichier quelconque renommé en `.mp3` est accepté, stocké, puis renvoyé comme de l'audio. | Vérifier les premiers octets du fichier (bibliothèque `file-type`). |
| 🟠 | **Validation minimale des comptes** | Le format de l'email n'est vérifié que par le frontend, et la seule règle sur le mot de passe est sa longueur (8 caractères). | Valider l'email côté serveur et imposer une politique de mot de passe. |
| 🟢 | **Données personnelles dans les journaux** | Les tentatives de connexion et d'inscription écrivent l'email en clair dans les logs. | Masquer l'email (`c***@example.com`) ou ne journaliser que l'identifiant. |
| 🟢 | **Pas de gestion complète du compte** | Il est impossible de changer son email ou son mot de passe, de réinitialiser un mot de passe oublié ou de supprimer son compte (droit à l'effacement du RGPD). | Routes `PUT /users/me/password`, `DELETE /users/me` (avec suppression des pistes) et réinitialisation par email. |
| 🟢 | **Session fixe de 2 heures, sans renouvellement** | L'utilisateur est déconnecté au milieu de son travail (voir aussi l'enregistreur, plus bas). | Refresh token, ou renouvellement glissant du JWT. |

## Données et robustesse

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🟠 | **Fichiers audio sur le disque local** (`data/uploads/`) | Le stockage est lié à une seule machine : il n'y a ni sauvegarde ni réplication, et le passage à plusieurs serveurs est impossible. Sur un hébergeur à disque éphémère (conteneur), les fichiers disparaissent au redémarrage. | Stockage objet (S3, Azure Blob, MinIO) ou MongoDB GridFS. |
| 🟠 | **Noms de fichiers accentués déformés** | Multer décode par défaut le nom du fichier en latin-1 : `Mélodie été.mp3` est enregistré `MÃ©lodie Ã©tÃ©.mp3` (vérifié avec Multer 2.5.0). L'enregistreur contourne le problème en retirant les accents du nom qu'il génère. L'import manuel, lui, est touché. | Option `defParamCharset: 'utf8'` dans la configuration de Multer (`backend/src/app.js`). |
| 🟠 | **Incohérences possibles entre la base et le disque** | Si l'effacement du fichier échoue lors d'un `DELETE`, la métadonnée est supprimée mais le fichier reste orphelin (réponse `500`). À l'inverse, un fichier effacé à la main donne une piste illisible (`404`). | Tâche de nettoyage périodique, ou suppression en deux temps (marquage, puis purge). |
| 🟢 | **Inscription simultanée avec le même email** | Deux requêtes parallèles passent toutes deux la vérification `User.exists`. L'index unique protège la base, mais la seconde reçoit un `500` au lieu d'un `409`. | Intercepter l'erreur MongoDB `E11000` et répondre `409`. |
| 🟢 | **Erreurs inattendues hors JSON** | Une route inconnue, un JSON mal formé ou une erreur `500` renvoient la page HTML par défaut d'Express. Sans `NODE_ENV=production`, cette page peut contenir la pile d'appels. | Gestionnaires finaux `404` et `500` renvoyant `{ message }` ; `NODE_ENV=production` en production. |
| 🟢 | **Format des pistes différent selon la route** | `GET /api/tracks` renvoie en plus `updatedAt` et `__v`, contrairement à `POST /api/tracks`. | Utiliser `toPublic()` ou une projection explicite dans la liste. |

## Fonctionnalités

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🟠 | **Pas de backing track dans l'enregistreur** | On ne peut pas encore jouer par-dessus une piste de sa bibliothèque : l'enregistreur ne superpose que des prises enregistrées au micro. C'est pourtant l'usage naturel de l'application. | Bouton « Ajouter une piste de la bibliothèque », qui la décode comme une prise (le circuit Web Audio le permet déjà). |
| 🟠 | **Prises perdues si la session expire** | Si le JWT expire pendant une séance, la sauvegarde reçoit un `401`. L'application déconnecte alors l'utilisateur et le renvoie vers `/login` sans confirmation, car la garde laisse partir quand il n'y a plus de token. Les prises en mémoire sont perdues. | Proposer de télécharger le MP3 localement en cas d'échec, ou ouvrir une reconnexion dans un dialogue sans quitter la page. |
| 🟠 | **Aucune sauvegarde du projet en cours** | Les prises ne vivent qu'en mémoire : un rechargement, un plantage ou la fermeture de l'onglet les efface, et un morceau sauvegardé ne peut plus être réédité prise par prise. | Conserver les prises dans IndexedDB, et/ou stocker un « projet » (prises + réglages) côté serveur. |
| 🟠 | **Pas de compensation de latence** | Une prise enregistrée en écoutant les autres arrive légèrement en retard (latence d'entrée et de sortie de la carte son). L'utilisateur doit corriger à la main avec « Départ à ». | Mesurer `AudioContext.outputLatency` et la latence d'entrée, puis décaler automatiquement la prise. |
| 🟢 | **Lecture après téléchargement complet** | Une piste est téléchargée entièrement en `Blob` avant de jouer, alors que le backend sait servir des plages (`Range`). Pour un fichier de 25 Mo, l'attente se remarque. | Lien de lecture signé à durée courte, utilisable directement dans `<audio src>`, qui profiterait du streaming. |
| 🟢 | **Bibliothèque minimale** | Il n'y a ni recherche, ni tri, ni filtre, ni renommage d'une piste, ni dossiers ou playlists, ni partage entre utilisateurs. | Route `PATCH /api/tracks/:id`, paramètre `q` de recherche, tri par titre ou date. |
| 🟢 | **Export limité** | L'export est uniquement en MP3 stéréo 192 kbit/s à 44,1 kHz. La limite de 25 Mo fixe la durée maximale à environ 18 minutes. | Choix du débit, export WAV, ou envoi par morceaux pour lever la limite. |
| 🟢 | **Profil non rechargé automatiquement** | Après un rechargement de la page, l'en-tête n'affiche plus le nom, et le profil demande de cliquer sur « Charger mon profil ». | Appeler `GET /api/users/me` au démarrage de l'application quand un token est présent. |

## Compatibilité navigateurs

| | Limite | Détail |
|---|---|---|
| 🟠 | **Micro uniquement en HTTPS** | `getUserMedia` n'est disponible que sur `https://` ou `localhost`. Un déploiement en HTTP simple désactive l'enregistreur (voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md)). |
| 🟠 | **Safari non testé pour l'enregistreur** | WebKit n'a pas de faux micro dans Playwright : les tests de l'enregistreur y sont ignorés. Safari enregistre en MP4/AAC et non en WebM/Opus. Ce cas est prévu dans le code, mais seule une vérification manuelle le couvre. |
| 🟢 | **Fond WebGL coûteux sur une petite configuration** | Sans carte graphique (machine virtuelle, vieux portable), le rendu logiciel du shader peut ralentir la page. L'utilisateur peut le couper, et il s'arrête automatiquement quand le système demande de réduire les animations. |

## Tests et outillage

| | Limite | Piste d'amélioration |
|---|---|---|
| 🟠 | **Pas d'intégration continue** : les tests ne sont lancés qu'à la main, rien n'empêche de fusionner une PR qui casse un test. | Workflow GitHub Actions (backend, frontend, et E2E Chromium) exigé avant chaque fusion. |
| 🟢 | **Contenu audio non vérifié par les tests backend** : ils contrôlent le type MIME et les octets, pas le décodage réel. | Petites fixtures audio réelles et vérification du décodage, en lien avec la vérification des premiers octets ci-dessus. |
| 🟢 | **Animations testées partiellement** : les tests E2E tournent avec « animations réduites », et un seul test garde le fond WebGL actif. | Acceptable : c'est un choix assumé pour la stabilité des tests. |
