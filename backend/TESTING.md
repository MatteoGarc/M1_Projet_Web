# Tests automatisés du backend

Depuis la racine du projet, avec Node.js 22.12 ou plus récent (validation effectuée avec Node.js 24.22.1) :

```powershell
cd backend
npm ci
npm test
```

Il n’est pas nécessaire de lancer `npm start`, de créer des comptes ou de configurer Atlas. Ne pas ajouter `--env-file=.env` aux commandes de test.

| Commande | Contenu |
| --- | --- |
| `npm test` | Tous les tests unitaires et d’intégration |
| `npm run test:unit` | Modèles, validations, hachage et projections publiques ; aucun MongoDB ni serveur HTTP |
| `npm run test:integration` | HTTP, MongoDB éphémère, fichiers, erreurs simulées, démarrage et parcours complet |
| `npm run test:coverage` | Suite complète et couverture native Node des fichiers `src/**/*.js` |

Le rapport standard `spec` affiche les cas réussis ou échoués. Le processus retourne 0 en succès et un code non nul en échec, y compris si MongoDB ne peut pas démarrer. Les logs récents du fichier en échec sont affichés ; pour tous les logs applicatifs sous PowerShell :

```powershell
$env:GPC_TEST_LOGS = '1'
npm test
Remove-Item Env:GPC_TEST_LOGS
```

## Installation et premier lancement

`mongodb-memory-server` est une dépendance de développement. Il lance un vrai processus MongoDB temporaire, sans service à installer. Son premier lancement ou son installation peut télécharger un binaire volumineux (environ 781 Mo pour le binaire Windows utilisé lors de la validation), puis l’extraire. Prévoir un accès réseau et suffisamment d’espace disque. Les lancements suivants réutilisent le cache.

Le cache habituel est `node_modules/.cache/mongodb-memory-server` ou le cache utilisateur choisi par la bibliothèque. `MONGOMS_DOWNLOAD_DIR` permet de choisir un cache partagé ; `MONGOMS_SYSTEM_BINARY` permet d’utiliser un binaire MongoDB local compatible dans un environnement sans réseau. Ces variables désignent un binaire/cache, jamais une base de données existante. Un binaire indisponible provoque un échec explicite des tests concernés. Le délai de démarrage du processus MongoDB est fixé à 60 secondes pour tenir compte de l’extraction et de l’analyse antivirus au premier lancement.

L’installation standard utilise `npm ci`, avec les dépendances de développement. Une installation `--omit=dev` ne permet pas d’exécuter les tests d’intégration.

## Organisation et isolation

- `test/unit/` : modèles `User` et `Track`, champs requis, normalisation, bcrypt, relation et projections publiques.
- `test/unit/startup.test.js` : configuration issue de l’environnement, port par défaut sans ouvrir le port 3000, erreur HTTP après démarrage et fermeture du serveur avant déconnexion en cas d’échec après écoute. Les ressources externes sont simulées pour ces scénarios ciblés.
- `test/unit/app-configuration.test.js` : configuration par défaut du dossier d’upload, variable `UPLOADS_DIR`, échec de création du dossier, et refus de démarrer si `FRONTEND_DIR` ne contient pas `index.html`, sans écrire dans les fichiers de l’application.
- `test/integration/frontend.test.js` : service du build Angular par l’API (`FRONTEND_DIR`) : `index.html` pour la racine et les routes de l’application, fichiers servis tels quels, `404` pour un fichier absent, priorité des routes `/api` et refus d’une route privée sans token.
- `test/integration/http-contract.test.js` : cas de contrat antérieurs conservés, avec modèles simulés et uploads désormais temporaires.
- Les autres fichiers d’intégration vérifient santé, inscription/connexion, JWT, profil, pagination, import, lecture et suppression, erreurs et démarrage.
- `test/integration/account.test.js` : changement de mot de passe et d'email (validation, mot de passe de confirmation, `403`, `409`, nouveau token), suppression du compte (pistes et fichiers effacés, comptes voisins intacts, fichier déjà absent, état partiel `500` avec `accountDeleted`).
- `test/integration/tracks-export.test.js` : export ZIP de toute la bibliothèque ou d'une sélection. L'archive est relue pour vérifier les signatures, les CRC, l'ordre, les noms uniques et les octets de chaque fichier. Les tests couvrent aussi le manifeste CSV, l'isolation entre comptes, les sélections invalides et un fichier manquant sur le disque.
- `test/unit/zip.test.js` et `test/unit/export.test.js` : écriture ZIP en flux (taille exacte, noms UTF-8, contre-pression, fichier modifié, client qui ferme la connexion), noms de fichiers sûrs, sélection `?ids=`, manifeste CSV et protection contre l'injection de formules. `test/helpers/zip-reader.js` est un lecteur ZIP minimal réservé aux tests.
- `test/integration/user-journey.test.js` vérifie un parcours complet Alice/Bob, de l’inscription à la suppression, en contrôlant les octets et la persistance.
- `test/integration/server-entry.test.js` lance le vrai point d’entrée `server.js` dans un processus enfant avec MongoDB éphémère, port aléatoire et répertoire de travail temporaire. Il vérifie la santé HTTP et la connexion au compte de démonstration, puis demande un arrêt propre par IPC pour fermer les ressources et permettre l’écriture de la couverture V8. Le lanceur `test/helpers/server-process.js` est réservé aux tests et ne modifie pas le code de production.
- `test/helpers/api.js` crée un port HTTP aléatoire, un dossier temporaire `gpc-tests-*`, un secret de test et, si nécessaire, une instance MongoDB locale éphémère. Les collections sont vidées entre les scénarios, sans supprimer leurs index.
- `test/run-tests.js` sélectionne explicitement les fichiers et démarre le runner Node sans jokers dépendant du shell. Les fichiers s’exécutent séquentiellement dans des processus isolés pour ne pas partager de mocks ou de connexion globale Mongoose.
- Les serveurs, connexions, processus MongoDB et répertoires temporaires sont nettoyés par les hooks, y compris après un échec. Le runner ne charge pas `.env`, retire `NODE_OPTIONS` dans ses processus enfants et ne transmet aux scénarios ni URI MongoDB, ni secret applicatif, ni `UPLOADS_DIR` ou `FRONTEND_DIR` venant du shell.

`createApp({ uploadsDir, jwtSecret, frontendDir })` conserve ses valeurs normales par défaut. Les tests injectent leurs propres valeurs. Le dossier d’upload n’est plus créé au simple import du module. `startServer()` isole le démarrage pour tester l’absence de configuration, la panne de connexion, la création unique du compte de démonstration et le port occupé, sans toucher aux routes.

Les tests HTTP utilisent réellement Express, JWT, Multer et le disque. Les cas MongoDB gardent les vrais modèles et leurs index. Les erreurs de base et de permissions difficiles à reproduire sont simulées dans un fichier distinct. Les en-têtes `Range` sont vérifiés avec les octets renvoyés. Les imports vérifient tous les MIME acceptés et les limites de 25 × 1024 × 1024 octets moins un, exactement et plus un.

Le cas d’erreur audio après émission des en-têtes est simulé au niveau de `sendFile` : le test vérifie le diagnostic et l’absence de seconde réponse d’erreur après le début du flux. Il complète les tests réels de téléchargement et de fichier absent.

Les petits contenus d’import sont des fixtures binaires déterministes ; le backend filtre le MIME multipart, il ne vérifie pas le décodage réel d’un MP3/WAV/OGG/M4A.

## Contrat et limites connues

Les routes, méthodes et enveloppes restent celles de `../API_CONTRACT.md`. Les propriétés publiques détaillées viennent des modèles actuels. `/health` est une route publique, comme l’indique le contrat.

Les tests d’erreur vérifient le fallback Express en mode production : les erreurs inattendues peuvent être HTML, sans imposer un format JSON générique absent du backend. En développement, Express peut exposer des traces ; ces tests ne garantissent pas leur confidentialité en mode développement.

Comportements complémentaires vérifiés : modification sans `name` = aucune modification et réponse 200 ; fichier audio absent = 404 ; échec disque après suppression des métadonnées = 500 avec état partiel ; `Range` valide = 206 et plage non satisfaisable = 416. Ces règles sont documentées dans le contrat.

La pagination est validée selon `../API_CONTRACT.md` : paramètres absents = valeurs par défaut ; entiers négatifs et zéro normalisés ; limite plafonnée à 20. Les décimaux, valeurs non finies, textes, chaînes vides, paramètres répétés ou structurés et nombres hors de l’intervalle des entiers sûrs sont rejetés avec `400`. Le décalage MongoDB est lui aussi contrôlé avant toute requête. Les anciens résultats décimaux et `page: null` sont ainsi corrigés.

`test/unit/pagination.test.js` vérifie la normalisation et les bornes numériques. `test/integration/pagination-validation.test.js` vérifie les refus HTTP, l’absence d’accès MongoDB sur entrée invalide et la priorité de l’authentification. Les tests avec MongoDB conservent la pagination réelle, le tri, les pages vides et l’isolation des propriétaires.

La couverture sert à repérer les chemins oubliés, sans seuil artificiel de 100 %. Elle ne remplace pas la matrice des scénarios. Les changements apportés pour isoler les tests ne corrigent pas les règles métier ambiguës.
