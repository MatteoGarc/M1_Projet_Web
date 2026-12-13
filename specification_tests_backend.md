# Spécification — tests automatisés du backend

## Objectif

Disposer d’une suite automatisée, lançable avec une commande, qui vérifie les fonctionnalités du backend et détecte les régressions. Aucun lancement manuel du serveur, compte préexistant ou préparation manuelle de données ne doit être nécessaire.

Ce document décrit les travaux à réaliser. Il n’ajoute ni tests, ni dépendances, ni scripts npm. Une suite réussie valide les scénarios couverts ; elle ne garantit pas l’absence de tout défaut.

## État actuel

Le backend est une API Express en modules ES, avec Mongoose, MongoDB, JWT, bcrypt et Multer. `backend/package.json` définit déjà `npm test` comme `node --test`.

Les fichiers `backend/test/api.test.js` et `backend/test/api-contract.test.js` couvrent partiellement la santé de l’API, les modèles, les refus JWT, l’import, la pagination et les autorisations des pistes. Ils utilisent `node:test`, `node:assert/strict`, `fetch` et des méthodes Mongoose simulées. Certains tests écrivent actuellement dans `data/uploads`.

Conserver les cas utiles et les répartir dans la future organisation, sans les exécuter deux fois. Le document `API_CONTRACT.md` est présent à la racine et constitue la référence HTTP pour les tests. Les détails propres à l’implémentation doivent être distingués des garanties explicitement décrites dans ce contrat.

## Référence contractuelle et points à préciser

Toutes les routes ci-dessous sont préfixées par `/api`. Vérifier les méthodes, les statuts et les enveloppes suivants :

| Méthode et route | Requête | Réponse attendue |
| --- | --- | --- |
| `GET /health` | Aucun corps | `{ "status": "ok" }` ; statut `200` prévu par l’implémentation |
| `POST /auth/register` | JSON `{name,email,password}` | `201`, `{token,user}` |
| `POST /auth/login` | JSON `{email,password}` | `200`, `{token,user}` |
| `GET /users/me` | JWT Bearer | `200`, objet `User` public |
| `PUT /users/me` | JWT Bearer et JSON `{name}` | `200`, objet `User` public |
| `GET /tracks?page=1&limit=5` | JWT Bearer | Objet `Page<Track>` ; statut `200` prévu par l’implémentation |
| `POST /tracks` | JWT Bearer et multipart `audio`, `title` | `201`, objet `Track` public |
| `GET /tracks/:id/audio` | JWT Bearer | Flux audio ; statut `200` pour un téléchargement complet réussi |
| `DELETE /tracks/:id` | JWT Bearer | `204`, sans corps ; route dite bonus dans le contrat mais présente dans le backend, donc à tester |

Le contrat définit les champs de `Page<Track>` : `items`, `page`, `limit`, `total`, `pages`. Il autorise MP3, WAV, OGG et M4A, avec un maximum de 25 Mo. La limite exacte de `25 × 1024 × 1024` octets vient de l’implémentation et doit être identifiée comme telle.

Pour les erreurs, reprendre les catégories contractuelles : `400` pour validation, `401` pour authentification, `404` pour ressource introuvable et `409` pour email déjà utilisé. Les messages précis et leur enveloppe ne sont pas définis dans le contrat : les assertions existantes sur `{message}` relèvent du comportement actuel du backend.

Points à traiter explicitement lors de l’implémentation des tests :

- La phrase introductive du contrat demande un JWT sauf pour inscription et connexion, mais `/health` est public dans le backend et dans les tests existants. Conserver le test de santé public et signaler cette ambiguïté documentaire ; ne pas ajouter une authentification sur cette route pour satisfaire la phrase générale.
- Le contrat ne détaille pas les propriétés de `User` et `Track`. Vérifier les projections publiques des modèles actuels et l’absence de secrets, sans présenter leur liste détaillée comme une exigence déjà écrite dans le contrat.
- Les longueurs minimales, la durée du JWT, le tri, le plafond de pagination, le titre de secours, la confidentialité entre propriétaires et les règles de nettoyage sont des comportements du backend à couvrir en complément du contrat.
- Le nom absent à la modification du profil, les paramètres de pagination décimaux ou non finis, le traitement précis des erreurs serveur et des fichiers manquants ne sont pas tranchés par le contrat. Documenter les comportements observés et décider de la règle attendue avant de figer des cas ambigus.
- Les réponses `206`/`416` aux requêtes `Range` et le `500` en cas d’échec disque sont des vérifications complémentaires de l’implémentation, sans garantie explicite dans le document HTTP actuel.

Si une clarification nécessite de modifier le contrat, la proposer séparément ; la rédaction de cette spécification ne modifie ni `API_CONTRACT.md`, ni l’API.

## Outils et niveaux de tests

Conserver `node:test` et `node:assert/strict`, sans ajouter Jest ou Vitest au backend. Utiliser `fetch`, `FormData` et `Blob` pour les requêtes HTTP.

### Tests unitaires

Tester les modèles et fonctions isolables sans connexion MongoDB ni serveur HTTP. Utiliser la validation asynchrone Mongoose pour exécuter les hooks concernés. Vérifier les comportements observables plutôt que recopier les formules du code.

### Tests HTTP avec dépendances simulées

Démarrer `createApp()` sur le port 0 et utiliser l’adresse effectivement allouée. Simuler ponctuellement les méthodes des modèles et les échecs disque pour vérifier contrats, autorisations et erreurs. Garder les vrais middlewares HTTP, JWT et Multer.

Ces tests font partie de la commande d’intégration, mais ne prouvent pas la persistance réelle. Restaurer chaque simulation après son test ; ne pas paralléliser des cas partageant des méthodes globales simulées.

### Tests d’intégration avec MongoDB réel isolé

Utiliser une instance MongoDB éphémère gérée par `mongodb-memory-server`, dépendance de développement prévue. Les vraies requêtes Mongoose, validations, index et écritures disque restent actifs. Attendre la création des index, notamment l’unicité de l’email, avant les scénarios qui en dépendent.

La première utilisation peut télécharger un binaire MongoDB compatible avec l’environnement. Documenter ce prérequis réseau et son cache ; une absence de binaire doit provoquer un échec explicite, pas un succès avec tests ignorés. Aucun compte Atlas ni service MongoDB installé manuellement n’est requis pour la commande standard.

## Isolation et cycle de vie

- Ne jamais charger `backend/.env` ni utiliser une base de développement ou de production.
- Créer un répertoire temporaire unique par suite avec `mkdtemp`, hors de `backend/data/uploads`.
- Prévoir une configuration injectable minimale de `createApp` pour le dossier d’upload et le secret JWT de test. Conserver les valeurs normales par défaut pour l’application. Éviter la création du dossier d’upload de production au simple import du module pendant les tests.
- Utiliser un secret réservé aux tests, fixé avant la création de l’application, et uniquement des identités fictives.
- Donner à chaque suite MongoDB sa propre base ou sa propre instance. Remettre les collections à zéro entre scénarios indépendants, en conservant les index.
- Fermer les serveurs HTTP, connexions MongoDB et instances éphémères ; supprimer seulement les répertoires temporaires créés par la suite, même après un échec.
- Utiliser des délais d’attente explicites et des dates de tri contrôlées, sans temporisations arbitraires.
- Ne journaliser aucun secret, mot de passe, JWT ou URI sensible. Les erreurs attendues doivent rester compréhensibles sans noyer le rapport.

Les petites adaptations nécessaires à cette isolation feront partie de l’implémentation future. Elles ne doivent pas changer silencieusement les règles métier ou les routes.

## Matrice des scénarios

| Fonctionnalité | Cas à automatiser | Vérifications principales |
| --- | --- | --- |
| Santé | `GET /api/health`, sans MongoDB | `200`, JSON contenant `status: ok` |
| Inscription | Données valides, champs absents, mot de passe de 7 et 8 caractères, nom trop court, email déjà utilisé avec casse différente | `201`, `400`, `409` selon le cas ; utilisateur persisté ; JWT vérifiable ; aucune donnée confidentielle retournée |
| Connexion | Identifiants valides, email avec casse différente, mauvais mot de passe, utilisateur inconnu, champs absents | `200` ou `401` ; même message pour utilisateur inconnu et mauvais mot de passe ; identité du JWT correcte |
| JWT | Absence, préfixe incorrect, token malformé, signature incorrecte, expiration ; token valide | Toutes les routes privées protégées, y compris `PUT /api/users/me` ; aucun accès métier après refus |
| Profil | `GET /api/users/me` pour utilisateur existant ou supprimé | Profil de l’identité authentifiée ; `200` ou `404` ; absence de mot de passe et de hash |
| Modification du profil | Nom valide, trop court, vide, absent ; utilisateur inexistant ; champs supplémentaires `email`, `password`, `role`, identifiant | Modification du nom seul ; validation ; autres champs sensibles inchangés ; comportement du nom absent à clarifier avant assertion |
| Liste des pistes | Collection vide, plusieurs pages, dernière page, page au-delà de la fin, tri, valeurs par défaut, limite plafonnée à 20 | `items`, `page`, `limit`, `total`, `pages` cohérents ; tri décroissant par date ; `id` public ; absence de `storedName` et `_id` |
| Paramètres de pagination | Valeurs négatives, zéro, texte, décimales, valeurs non finies | Aucune erreur non maîtrisée ; préciser normalisation ou rejet des cas ambigus plutôt que figer un défaut |
| Import | Fichier valide pour chaque MIME autorisé, titre explicite ou absent, champ `audio` absent, mauvais nom de champ, plusieurs fichiers, MIME interdit | `201` ou `400` ; titre de secours ; propriétaire issu du JWT ; nom de stockage aléatoire ; métadonnées et contenu disque cohérents |
| Taille d’import | Juste sous 25 × 1024 × 1024 octets, exactement cette taille, un octet au-dessus | Taille autorisée acceptée ; dépassement refusé ; aucun fichier partiel restant |
| Échec après import | Échec de création MongoDB après écriture ; échec du nettoyage | Erreur HTTP ; tentative de suppression du fichier orphelin ; diagnostic si nettoyage impossible |
| Lecture audio | Propriétaire, autre utilisateur, piste inconnue, identifiant invalide, fichier physique manquant | Contenu binaire exact et bon MIME en succès ; refus sans exposer le chemin de stockage ; statut d’erreur conforme au cas |
| Lecture partielle | En-tête `Range` valide, plage non satisfaisable | `206`, octets et en-têtes corrects ; `416` pour plage invalide si applicable au comportement de `sendFile` |
| Suppression | Propriétaire, autre utilisateur, piste inexistante, identifiant invalide, deuxième suppression | `204` sans corps en succès ; document et fichier absents ; `404` sans toucher aux données d’autrui |
| Échec disque à la suppression | Document supprimé mais suppression du fichier impossible | Comportement actuel : `500` avec message dédié ; état partiel explicitement vérifié |
| Erreurs transversales | Validation Mongoose, CastError, panne simulée de MongoDB, JSON malformé | Réponse HTTP terminée, statut pertinent, absence de secrets ; ne pas imposer un format JSON générique que le backend n’implémente pas encore |

### Modèles et confidentialité

- `User` : champs requis, longueur minimale du nom, trim et normalisation de l’email ; hachage bcrypt après validation ; mot de passe correct accepté et incorrect refusé.
- Avec MongoDB : email unique réellement garanti par l’index, hash non sélectionné par défaut, mot de passe brut absent du document stocké. Ne pas confondre `unique` avec un validateur Mongoose.
- `Track` : champs requis, lien `ownerId` vers `User`, conservation des métadonnées attendues.
- `toPublic()` des deux modèles : structure attendue et exclusion des propriétés internes/confidentielles.
- JWT émis à l’inscription et à la connexion : signature, `sub`, email, expiration prévue de deux heures et absence de mot de passe ; utiliser des tokens déjà expirés plutôt qu’attendre leur expiration.

La validation d’un MIME multipart ne prouve pas que le contenu est un fichier audio décodable. Les tests ne doivent pas présenter le backend actuel comme validant la signature binaire des formats.

### Isolation entre utilisateurs

Créer Alice et Bob. Vérifier avec de vraies données que la liste d’Alice ne contient aucune piste de Bob et réciproquement. Bob ne peut ni lire ni supprimer la piste d’Alice, même s’il connaît son identifiant. Vérifier aussi le disque et les documents après chaque tentative refusée.

### Parcours complet

Un scénario dédié conserve son état entre les étapes suivantes : inscription d’Alice et Bob, connexion d’Alice, consultation et modification du profil, import d’un petit fichier audio déterministe, liste et téléchargement exact du fichier, refus de lecture et de suppression par Bob, suppression par Alice, puis vérification de la liste et de l’absence du document et du fichier.

### Démarrage du serveur

Prévoir des tests séparés pour la configuration MongoDB absente, l’échec de connexion et l’initialisation du compte de démonstration sans duplication. Ne pas importer directement `server.js` dans les tests des routes. Pour tester sa logique, prévoir une fonction de démarrage injectable ou un processus enfant avec configuration entièrement isolée ; ne pas dépendre d’un port fixe ni d’Atlas.

## Organisation cible

```text
backend/test/
  helpers/                  # HTTP, MongoDB temporaire, fixtures, nettoyage
  unit/
    user-model.test.js
    track-model.test.js
  integration/
    health.test.js
    auth.test.js
    profile.test.js
    tracks-list.test.js
    tracks-upload.test.js
    tracks-audio.test.js
    tracks-delete.test.js
    errors.test.js
    user-journey.test.js
    startup.test.js
  run-tests.js              # Sélection des suites et lancement de node:test
```

Répartir les tests HTTP simulés et MongoDB au sein de fichiers distincts si nécessaire pour éviter le partage de mocks. Les helpers ne doivent pas être découverts comme fichiers de tests.

## Commandes

### Disponible actuellement

Depuis la racine du projet :

```powershell
cd backend
npm test
```

Cette commande exécute uniquement les tests déjà présents. Les commandes ci-dessous sont la cible de l’implémentation future et ne sont pas encore disponibles.

### Commandes à ajouter

```powershell
cd backend
npm test
npm run test:unit
npm run test:integration
npm run test:coverage
```

| Commande cible | Comportement |
| --- | --- |
| `npm test` | Tous les tests, y compris MongoDB éphémère et parcours complet |
| `npm run test:unit` | Tests sans serveur HTTP ni MongoDB |
| `npm run test:integration` | Tests HTTP, persistance, fichiers et démarrage |
| `npm run test:coverage` | Suite complète avec couverture native Node (`--experimental-test-coverage`) |

Implémenter la sélection dans un petit lanceur Node portable utilisant `process.execPath` et des listes explicites de fichiers, pour fonctionner sous Windows comme sous Linux sans dépendre de l’expansion des jokers du shell. Propager le code de sortie du runner. Prévoir un rapport lisible de type `spec`. Utiliser une version Node compatible avec les dépendances et les options retenues, et la consigner dans la documentation backend.

Une fois les dépendances de développement ajoutées au manifeste et au lockfile, l’installation normale se fera avec `npm ci`. Ne pas imposer `npm start` avant les tests.

## Résultats et critères d’acceptation

- Chaque fonctionnalité possède au minimum un cas nominal, ses validations importantes et ses règles d’autorisation applicables.
- Les tests vérifient statut, corps et en-têtes utiles, mais aussi les effets sur MongoDB et les fichiers lorsque pertinents.
- Les commandes retournent 0 si tous les tests réussissent et un code non nul sinon. Un prérequis MongoDB manquant ne doit pas masquer des tests non exécutés.
- Deux exécutions consécutives réussissent sans nettoyage manuel et sans serveur ni connexion persistants.
- Aucun test ne touche aux utilisateurs, collections ou fichiers réels du projet.
- La couverture sert à repérer les branches oubliées ; aucun objectif arbitraire de 100 % ni test recopiant simplement l’implémentation.
- Documenter les défauts révélés et distinguer ajout de tests et correction métier. Ne pas changer les réponses de l’API sans décision explicite et mise à jour du contrat appropriée.
- Aucun changement du frontend n’est requis.

## Conservation locale

Ce fichier suit la convention `specification_*.md` déjà ignorée par le `.gitignore` racine. Il doit rester local et ne pas être ajouté de force à Git.
