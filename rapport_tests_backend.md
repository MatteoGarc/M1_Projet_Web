# Rapport — tests automatisés du backend

Date : 17 novembre 2026.

## Objectif des travaux

Les travaux ont porté sur l’intégration d’une suite complète de tests automatisés pour le backend, la correction des anomalies de pagination et la documentation des comportements attendus de l’API.

Le backend dispose désormais de **143 tests**. Ils permettent de vérifier les fonctionnalités et de détecter des régressions lors des prochaines modifications, sans démarrer manuellement le serveur ni préparer des comptes ou des fichiers.

## Fonctionnalités vérifiées

Les tests couvrent :

- La santé de l’API, y compris sans connexion MongoDB.
- L’inscription, la connexion, les JWT et la protection des routes privées.
- La consultation et la modification du profil.
- La liste des pistes, le tri et la pagination.
- L’import des fichiers audio, les formats MIME autorisés et les limites de taille.
- La lecture des fichiers, leur contenu binaire, leur type MIME et les requêtes partielles `Range`.
- La suppression des métadonnées et des fichiers physiques.
- Le démarrage du serveur, la préparation du compte de démonstration et les erreurs de configuration ou de connexion.

Les scénarios vérifient aussi les erreurs : données invalides, fichier absent ou trop volumineux, mauvais format, panne MongoDB et échec des opérations disque. Ils contrôlent les réponses HTTP et, lorsque nécessaire, les effets réels sur la base de données et les fichiers.

## Fonctionnement des tests

### Outils utilisés

Le backend conserve les outils natifs de Node.js : `node:test` pour l’exécution et `node:assert/strict` pour les assertions. Les appels HTTP sont réalisés avec `fetch`, et les imports avec `FormData` et `Blob`. Aucun framework de tests supplémentaire comme Jest ou Vitest n’a été ajouté au backend.

### Tests unitaires

Les tests unitaires vérifient les modèles et les règles isolables, sans serveur HTTP ni connexion MongoDB :

- Champs obligatoires et validations des modèles `User` et `Track`.
- Normalisation des emails et des noms.
- Hachage bcrypt et vérification des mots de passe.
- Projections publiques excluant les champs confidentiels.
- Validation et normalisation des paramètres de pagination.
- Configuration du démarrage et gestion de certaines erreurs, avec ressources externes simulées.

### Tests d’intégration

Les tests d’intégration envoient des requêtes à une véritable application Express. Pour les scénarios de persistance, `mongodb-memory-server` démarre un **vrai processus MongoDB temporaire**. Les requêtes Mongoose, les sauvegardes, les validations et les index sont donc réellement exécutés.

La première installation ou utilisation peut télécharger un binaire MongoDB volumineux. Les exécutions suivantes réutilisent son cache. Aucun compte Atlas ni service MongoDB installé manuellement n’est nécessaire pour ces tests.

Les tests HTTP antérieurs avec modèles simulés ont été conservés et réorganisés. Les erreurs difficiles à reproduire de façon fiable, comme un refus de permission disque, sont simulées ponctuellement. Ces cas complètent les vérifications avec une vraie base, sans les remplacer.

Les petites fixtures d’import sont des contenus binaires déterministes. Les tests vérifient le filtrage MIME et le transport des octets ; ils ne présentent pas le backend comme validant le décodage réel des formats audio.

### Isolation et nettoyage

Chaque suite utilise des identités fictives, un port HTTP aléatoire, un secret JWT de test et un dossier temporaire pour les uploads. Les suites MongoDB possèdent leur propre environnement éphémère, et leurs collections sont nettoyées entre les scénarios indépendants en conservant les index.

Les tests ne chargent pas `backend/.env` et n’utilisent pas les données normales de l’application. Les serveurs HTTP, connexions, processus MongoDB et fichiers temporaires sont nettoyés par les hooks, y compris après un échec.

Les fichiers de tests s’exécutent séquentiellement dans des processus isolés afin d’éviter le partage de mocks ou de connexion globale Mongoose. Des délais d’attente explicites empêchent les opérations de rester indéfiniment en attente.

### Autorisations et parcours complet

Les scénarios avec Alice et Bob vérifient qu’un utilisateur ne voit pas les pistes d’un autre dans sa liste et ne peut ni les lire ni les supprimer, même en connaissant leur identifiant. Les documents et les fichiers restent intacts après les tentatives refusées.

Un parcours complet reproduit l’utilisation de l’application : inscription, connexion, consultation et modification du profil, import d’un morceau, liste, téléchargement exact, tentative d’accès par un autre utilisateur, puis suppression et vérification de l’état final.

## Adaptations nécessaires à la testabilité

`createApp()` accepte désormais un dossier d’upload et un secret JWT configurables par instance. Les valeurs normales restent disponibles pour l’utilisation habituelle. Le dossier d’upload n’est plus créé au simple import du module : sa création intervient lors de la construction de l’application.

La logique de démarrage a été extraite dans `backend/src/startup.js`. Elle connecte MongoDB, prépare le compte de démonstration puis ouvre le serveur HTTP. `backend/src/server.js` reste le point d’entrée et signale un échec du démarrage.

Cette séparation permet de tester la configuration absente, la panne de connexion, le port occupé, la création unique du compte de démonstration et le nettoyage après un échec. Des tests ciblés vérifient aussi une erreur HTTP après le début de l’écoute et la fermeture du serveur avant la déconnexion MongoDB si le démarrage échoue après l’ouverture du port.

Un test lance réellement `server.js` dans un processus enfant, avec une base éphémère et un répertoire de travail temporaire. Il vérifie la santé HTTP et la connexion au compte de démonstration, puis demande un arrêt propre par IPC. Le lanceur réservé aux tests permet ainsi de libérer les ressources et d’écrire la couverture V8 sans modifier le code de production.

Le cas du dossier d’upload inaccessible est également testé. Pour la lecture audio, un scénario simule une erreur après émission des en-têtes afin de vérifier le diagnostic et l’absence d’une seconde réponse d’erreur après le début du flux.

## Corrections de pagination

### Anomalies constatées

L’exploration initiale a révélé que `page=1.5&limit=2.5` pouvait produire des métadonnées décimales et que `page=Infinity` pouvait produire `page: null` dans le JSON. Certaines conversions implicites acceptaient également des valeurs ambiguës.

### Validation intégrée

La validation est désormais centralisée dans `backend/src/pagination.js`, avant toute requête MongoDB.

| Entrée | Comportement |
| --- | --- |
| Paramètre absent | `page=1` et `limit=5` par défaut |
| `page=0` ou entier négatif | Page ramenée à `1` |
| `limit=0` | Limite ramenée à `5` |
| Limite entière négative | Limite ramenée à `1` |
| Limite entière supérieure à `20` | Limite plafonnée à `20` |
| Décimal, y compris `2.0` | Rejet avec `400` |
| `Infinity`, `NaN`, texte ou chaîne vide | Rejet avec `400` |
| Paramètre répété, tableau ou objet | Rejet avec `400` |
| Entier non sûr ou décalage non sûr | Rejet avec `400` |

Les valeurs fournies doivent contenir uniquement des chiffres, avec éventuellement un signe `-` initial, sans espace. Les zéros initiaux sont acceptés ; les notations exponentielles et hexadécimales sont refusées.

Chaque valeur numérique doit être un entier sûr JavaScript avant normalisation. Le décalage `(page - 1) × limit` doit lui aussi rester un entier sûr après normalisation.

Une entrée invalide renvoie :

```json
{ "message": "Paramètres de pagination invalides" }
```

L’authentification reste prioritaire : une requête non authentifiée reçoit `401`, même si ses paramètres de pagination sont invalides.

Les nouveaux tests vérifient ces règles et confirment qu’aucune requête MongoDB n’est exécutée après un refus de validation. Les tests de pagination réelle, de tri, de pages vides ou hors bornes et d’isolation des propriétaires sont conservés.

## Commandes disponibles

Depuis la racine du projet :

```powershell
cd backend
npm ci
```

Puis :

| Commande | Fonction |
| --- | --- |
| `npm test` | Exécuter tous les tests |
| `npm run test:unit` | Exécuter les tests unitaires |
| `npm run test:integration` | Exécuter les tests d’intégration |
| `npm run test:coverage` | Exécuter la suite complète avec couverture native Node |

Il n’est pas nécessaire d’exécuter `npm start` avant les tests. Les commandes retournent `0` en cas de succès et un code non nul en cas d’échec, y compris lorsqu’un prérequis MongoDB manque. Le rapport `spec` affiche les résultats ; les logs récents du fichier en échec facilitent le diagnostic.

## Résultats de validation

La dernière exécution de `npm run test:coverage` a terminé avec les résultats suivants :

| Indicateur | Résultat |
| --- | ---: |
| Tests exécutés | 143 |
| Tests réussis | 143 |
| Échecs | 0 |
| Tests ignorés ou en attente | 0 |
| Couverture des lignes | 100 % |
| Couverture des branches | 100 % |
| Couverture des fonctions | 100 % |

Ces pourcentages concernent les fichiers source du backend inclus dans le rapport : `app.js`, `startup.js`, `server.js`, `pagination.js` et les modèles `User.js` et `Track.js`.

La validation a été effectuée avec Node.js 24.22.1. Les résultats correspondent à l’état testé lors des travaux, et doivent être revérifiés après de nouvelles modifications.

Une couverture de 100 % signifie que les chemins mesurés ont été exécutés par les tests. Elle ne garantit pas l’absence de tout défaut, ni que toutes les combinaisons d’entrées possibles ont été vérifiées.

## Documentation mise à jour et limites

- [backend/TESTING.md](backend/TESTING.md) décrit les commandes, l’isolation, les prérequis et les scénarios.
- [API_CONTRACT.md](API_CONTRACT.md) définit désormais précisément les paramètres, la normalisation et les erreurs de pagination.
- Le rapport de couverture généré lors de la validation se trouve dans [backend/coverage-branches.log](backend/coverage-branches.log), s’il est conservé localement.

Les tests d’erreur vérifient notamment le fallback Express en mode production. Ils ne garantissent pas la confidentialité des traces de développement, et n’imposent pas un format JSON générique absent du backend. L’ambiguïté documentaire concernant l’authentification de `/health` reste signalée dans `TESTING.md` ; cette route conserve son accès public.

Les adaptations de testabilité et les corrections de pagination n’ont nécessité aucun changement du frontend.
