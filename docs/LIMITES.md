# Limites connues et pistes d'amélioration

Ce document recense honnêtement ce que le projet ne fait pas, ou fait imparfaitement, dans son état actuel. Chaque point indique **pourquoi c'est un problème** et **comment l'améliorer**.

Gravité : 🔴 à traiter avant toute mise en production · 🟠 gênant · 🟢 mineur ou confort.

**Sommaire** : [Sécurité](#sécurité) · [Données et robustesse](#données-et-robustesse) · [Export](#export) · [Fonctionnalités](#fonctionnalités) · [Compatibilité navigateurs](#compatibilité-navigateurs) · [Tests et outillage](#tests-et-outillage)

---

## Sécurité

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🔴 | **Compte de démonstration créé à chaque démarrage** (`demo@example.com` / `Demo1234!`, dans `startup.js`) | Ses identifiants sont publics : sur un serveur en ligne, n'importe qui peut se connecter avec. | Ne le créer qu'en développement (par exemple avec une variable `SEED_DEMO=true`). |
| 🔴 | **Secret JWT par défaut** : sans `JWT_SECRET`, le backend signe les tokens avec `"tp1-development-secret"` | Ce secret est écrit dans le code public : on peut fabriquer un token valide pour n'importe quel utilisateur. `npm run start:local` démarre sans fichier `.env` et y est donc exposé. | Refuser de démarrer sans `JWT_SECRET`, comme c'est déjà le cas sans `MONGODB_URI`. |
| 🟠 | **Token stocké dans `localStorage`** | Une faille XSS permettrait de le lire et de l'envoyer ailleurs. Angular échappe les templates par défaut, ce qui limite le risque sans l'annuler. | Cookie `HttpOnly` + `Secure` + `SameSite`, avec une protection CSRF. |
| 🟠 | **Les tokens déjà émis ne sont jamais révoqués** | Le JWT est sans état. Après un changement de mot de passe ou d'email, un token volé reste valable jusqu'à son expiration (2 h au plus). Après une suppression de compte, un ancien token ne donne plus accès à aucune donnée, mais il permettrait encore d'importer un fichier rattaché à un compte inexistant. | Ajouter au token une « version de session », incrémentée à chaque changement sensible et vérifiée par le middleware `auth`, qui vérifierait aussi que le compte existe toujours. |
| 🟠 | **Pas de limitation de débit** sur `/api/auth/login`, `/api/auth/register` et les routes qui vérifient un mot de passe | Les mots de passe peuvent être essayés en masse (force brute), et des comptes créés en masse. | `express-rate-limit` sur ces routes. |
| 🟠 | **CORS ouvert à toutes les origines** (`app.use(cors())`) | N'importe quel site peut appeler l'API depuis un navigateur. Comme le token voyage dans un en-tête et non dans un cookie, le risque reste limité. | Restreindre `origin` au domaine du frontend. |
| 🟠 | **Type de fichier déclaré, pas vérifié** | Le backend se fie au type MIME annoncé par le client. Un fichier quelconque renommé en `.mp3` est accepté, stocké, puis renvoyé comme de l'audio. | Vérifier les premiers octets du fichier (bibliothèque `file-type`). |
| 🟠 | **Adresses email non vérifiées** | Le format de l'email n'est contrôlé par le serveur que lors d'un changement d'adresse, pas à l'inscription. Aucun email de confirmation n'est envoyé : on peut s'inscrire, ou passer, à une adresse qui n'est pas la sienne. La seule règle sur le mot de passe est sa longueur (8 caractères). | Valider le format dès l'inscription, envoyer un lien de confirmation, imposer une politique de mot de passe. |
| 🟢 | **Pas de « mot de passe oublié »** | Le mot de passe se change et le compte se supprime depuis les Paramètres, mais un utilisateur qui a oublié son mot de passe n'a aucun recours. | Réinitialisation par email, avec un lien à usage unique et à durée limitée. |
| 🟢 | **Données personnelles dans les journaux** | Les tentatives de connexion et d'inscription écrivent l'email en clair dans les logs. | Masquer l'email (`c***@example.com`) ou ne journaliser que l'identifiant. |
| 🟢 | **Session fixe de 2 heures, sans renouvellement** | L'utilisateur est déconnecté au milieu de son travail (voir aussi l'enregistreur, plus bas). | Refresh token, ou renouvellement glissant du JWT. |

## Données et robustesse

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🟠 | **Fichiers audio sur le disque local** (`data/uploads/`) | Le stockage est lié à une seule machine : il n'y a ni sauvegarde ni réplication, et le passage à plusieurs serveurs est impossible. Sur un hébergeur à disque éphémère (conteneur), les fichiers disparaissent au redémarrage. | Stockage objet (S3, Azure Blob, MinIO) ou MongoDB GridFS. |
| 🟠 | **Noms de fichiers accentués déformés** | Multer décode par défaut le nom du fichier en latin-1 : `Mélodie été.mp3` est enregistré `MÃ©lodie Ã©tÃ©.mp3` (vérifié avec Multer 2.5.0). Ce nom d'origine déformé est affiché sur la carte et repris dans le manifeste des exports ZIP. L'enregistreur contourne le problème en retirant les accents du nom qu'il génère, et les fichiers exportés, eux, sont nommés d'après le **titre**, qui n'est pas touché. | Option `defParamCharset: 'utf8'` dans la configuration de Multer (`backend/src/app.js`). |
| 🟠 | **Incohérences possibles entre la base et le disque** | Si l'effacement d'un fichier échoue lors d'un `DELETE` (piste ou compte), la métadonnée est supprimée mais le fichier reste orphelin (réponse `500`). À l'inverse, un fichier effacé à la main donne une piste illisible (`404`) ; l'export ZIP la saute et la signale. | Tâche de nettoyage périodique, ou suppression en deux temps (marquage, puis purge). |
| 🟢 | **Inscription simultanée avec le même email** | Deux requêtes parallèles passent toutes deux la vérification `User.exists`. L'index unique protège la base, mais la seconde reçoit un `500` au lieu d'un `409`. Le changement d'email, lui, gère déjà ce cas. | Intercepter l'erreur MongoDB `E11000` et répondre `409`. |
| 🟢 | **Erreurs inattendues hors JSON** | Une route inconnue, un JSON mal formé ou une erreur `500` renvoient la page HTML par défaut d'Express. Sans `NODE_ENV=production`, cette page peut contenir la pile d'appels. | Gestionnaires finaux `404` et `500` renvoyant `{ message }` ; `NODE_ENV=production` en production. |
| 🟢 | **Format des pistes différent selon la route** | `GET /api/tracks` renvoie en plus `updatedAt` et `__v`, contrairement à `POST /api/tracks`. | Utiliser `toPublic()` ou une projection explicite dans la liste. |

## Export

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🟠 | **L'archive ZIP passe par la mémoire du navigateur** | Une simple balise `<a href>` ne peut pas envoyer le JWT. L'archive est donc téléchargée dans un `Blob`, puis proposée à l'enregistrement. Pour une grosse bibliothèque (plusieurs centaines de Mo), la mémoire de l'onglet est fortement sollicitée, et rien n'arrive sur le disque avant la fin. | Lien de téléchargement signé, à usage unique et de courte durée, que le navigateur télécharge directement et en flux. |
| 🟠 | **Conversion gourmande en mémoire et en calcul** | Pour convertir en MP3 ou en WAV, la piste entière est décodée en son brut (environ 21 Mo par minute en stéréo), puis encodée dans l'onglet. Une piste de 18 minutes demande ainsi plusieurs centaines de Mo et des dizaines de secondes. L'interface reste réactive, car le travail est découpé en tranches, mais il reste sur le fil principal. | Décodage et encodage par morceaux dans un Web Worker (WebCodecs). |
| 🟢 | **ZIP limité à 4 Go et 65 535 fichiers** | L'archive n'utilise pas l'extension ZIP64 : au-delà, le serveur répond `413` et il faut exporter par sélections. | Écrire les en-têtes ZIP64, ou utiliser une bibliothèque comme `archiver`. |
| 🟢 | **Sélection limitée à 200 pistes par export** | Les identifiants voyagent dans l'URL (`?ids=…`), dont la longueur est limitée. | Route `POST /api/tracks/export` avec la liste dans le corps JSON. |
| 🟢 | **Réencoder un MP3 dégrade le son** | Exporter en MP3 une piste qui est déjà un MP3 ajoute une seconde compression avec perte. La boîte d'export le signale, mais ne l'empêche pas. | Proposer seulement « Format d'origine » et « WAV » pour une source MP3. |

## Fonctionnalités

| | Limite | Pourquoi c'est un problème | Piste d'amélioration |
|---|---|---|---|
| 🟠 | **Pas de backing track dans l'enregistreur** | On ne peut pas encore jouer par-dessus une piste de sa bibliothèque : l'enregistreur ne superpose que des prises enregistrées au micro. C'est pourtant l'usage naturel de l'application. | Bouton « Ajouter une piste de la bibliothèque », qui la décode comme une prise (le circuit Web Audio et `decodeAudio` le permettent déjà). |
| 🟠 | **Prises perdues si la session expire** | Si le JWT expire pendant une séance, la sauvegarde reçoit un `401`. L'application déconnecte alors l'utilisateur et le renvoie vers `/login` sans confirmation, car la garde laisse partir quand il n'y a plus de token. Les prises en mémoire sont perdues. | Proposer de télécharger le MP3 localement en cas d'échec, ou ouvrir une reconnexion dans un dialogue sans quitter la page. |
| 🟠 | **Aucune sauvegarde du projet en cours** | Les prises ne vivent qu'en mémoire : un rechargement, un plantage ou la fermeture de l'onglet les efface, et un morceau sauvegardé ne peut plus être réédité prise par prise. | Conserver les prises dans IndexedDB, et/ou stocker un « projet » (prises + réglages) côté serveur. |
| 🟠 | **Pas de compensation de latence** | Une prise enregistrée en écoutant les autres arrive légèrement en retard (latence d'entrée et de sortie de la carte son). L'utilisateur doit corriger à la main avec « Départ à ». | Mesurer `AudioContext.outputLatency` et la latence d'entrée, puis décaler automatiquement la prise. |
| 🟠 | **Licence du fond réactif non vérifiée** | Le shader du fond réactif adapte « Squares Background v2 » de vamoss, publié sur Shadertoy. Ses conditions de réutilisation n'ont pas été vérifiées (voir `shader-source.ts`). Les presets Butterchurn sont sous licence MIT et les shaders ISF ont été écrits pour le projet. | Vérifier la licence et créditer l'auteur dans l'interface, ou remplacer ce shader par un shader original. |
| 🟢 | **Préférences propres au navigateur** | Thème, couleur d'accent, taille du texte, visuels actifs ou suspendus, pistes par page, format d'export et favoris des visuels sont enregistrés dans le `localStorage`. Ils ne suivent pas le compte sur un autre appareil, et disparaissent si l'on efface les données du site. Le mode de visualisation, l'intensité et la sensibilité ne sont pas mémorisés du tout. | Les enregistrer dans le document utilisateur (route `PUT /api/users/me/preferences`), en gardant le `localStorage` comme cache pour l'affichage immédiat. |
| 🟢 | **Lecture après téléchargement complet** | Une piste est téléchargée entièrement en `Blob` avant de jouer, alors que le backend sait servir des plages (`Range`). Pour un fichier de 25 Mo, l'attente se remarque. | Lien de lecture signé à durée courte, utilisable directement dans `<audio src>`, qui profiterait du streaming. |
| 🟢 | **Bibliothèque minimale** | Il n'y a ni recherche, ni tri, ni filtre, ni renommage d'une piste, ni dossiers ou playlists, ni partage entre utilisateurs. | Route `PATCH /api/tracks/:id`, paramètre `q` de recherche, tri par titre ou date. |
| 🟢 | **L'enregistreur ne sauvegarde qu'en MP3** | La sauvegarde se fait en MP3 stéréo 192 kbit/s à 44,1 kHz, et la limite de 25 Mo fixe la durée maximale à environ 18 minutes. Exporter ensuite ce morceau en WAV depuis la bibliothèque ne rend pas la qualité perdue. | Choix du format à la sauvegarde (WAV sans perte), ou envoi par morceaux pour lever la limite. |

## Compatibilité navigateurs

| | Limite | Détail |
|---|---|---|
| 🟠 | **Micro uniquement en HTTPS** | `getUserMedia` n'est disponible que sur `https://` ou `localhost`. Un déploiement en HTTP simple désactive l'enregistreur (voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md)). |
| 🟠 | **Safari non testé pour l'enregistreur** | WebKit n'a pas de faux micro dans Playwright : les tests de l'enregistreur y sont ignorés. Safari enregistre en MP4/AAC et non en WebM/Opus. Ce cas est prévu dans le code, mais seule une vérification manuelle le couvre. |
| 🟢 | **Conversion selon les formats que le navigateur sait décoder** | Convertir une piste en MP3 ou en WAV passe par le décodeur du navigateur : un format qu'il ne sait pas lire (par exemple de l'OGG sur certaines versions de Safari) ne peut être exporté que dans son format d'origine. |
| 🟢 | **Navigateurs anciens : apparence dégradée** | Les thèmes utilisent `color-mix()` et le sélecteur `:has()` (Chrome 111+, Firefox 121+, Safari 16.2+). Sur un navigateur plus ancien, certaines teintes et la mise en évidence des choix disparaissent, mais l'application reste utilisable. |
| 🟢 | **Visualisations WebGL coûteuses sur une petite configuration** | Sans carte graphique (machine virtuelle, vieux portable), le rendu logiciel des visuels peut ralentir la page. Leurs performances sur un vrai téléphone n'ont pas été mesurées. L'utilisateur peut les suspendre (bouton de la bibliothèque ou Paramètres), et elles s'arrêtent automatiquement quand le système demande de réduire les animations. |

## Tests et outillage

| | Limite | Piste d'amélioration |
|---|---|---|
| 🟠 | **Pas d'intégration continue** : les tests ne sont lancés qu'à la main, rien n'empêche de fusionner une PR qui casse un test. | Workflow GitHub Actions (backend, frontend, et E2E Chromium) exigé avant chaque fusion. |
| 🟢 | **Contenu audio non vérifié par les tests backend** : ils contrôlent le type MIME et les octets, pas le décodage réel. | Petites fixtures audio réelles et vérification du décodage, en lien avec la vérification des premiers octets ci-dessus. |
| 🟢 | **Animations testées partiellement** : les tests E2E tournent avec « animations réduites », et un seul test garde le fond WebGL actif. | Acceptable : c'est un choix assumé pour la stabilité des tests. |
| 🟢 | **Réaction des visuels à la musique non évaluée à l'oreille** : les tests vérifient les calculs (bandes de fréquences, attaques, lissage) sur des signaux de synthèse, et le navigateur a été contrôlé à la main, mais pas l'adéquation des visuels à un ensemble varié de morceaux. | Écoutes comparatives sur des musiques calmes, compressées et percussives, pour ajuster les seuils. |
