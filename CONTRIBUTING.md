# Contribuer au projet

Ce document décrit comment l'équipe travaille sur Guitar Practice Cloud : les branches, les commits, les pull requests, les conventions de code et la place des assistants IA.

## Organisation des branches

```
main ◀──── develop ◀──── feature/make_mp3
  ▲            ▲   ◀──── feature/test_backend
  │            └── ◀──── fix/vulnerability
  └─ version rendue
```

| Branche | Rôle | Qui écrit dedans |
|---|---|---|
| `main` | Version stable, celle qui est **rendue** à chaque échéance | Uniquement par fusion depuis `develop` |
| `develop` | Branche d'intégration : tout le travail terminé s'y retrouve | Uniquement par pull request |
| `feature/<sujet>` | Une nouvelle fonctionnalité (`feature/background`, `feature/test_frontend`…) | Son auteur |
| `fix/<sujet>` | Une correction (`fix/vulnerability`…) | Son auteur |
| `docs/<sujet>` | De la documentation uniquement | Son auteur |

On ne committe **jamais directement** sur `main` ni sur `develop`.

## Déroulement d'une contribution

1. **Partir d'un `develop` à jour**

   ```bash
   git switch develop
   git pull
   git switch -c feature/mon-sujet
   ```

2. **Travailler par petits commits** (voir le format ci-dessous).

3. **Récupérer les nouveautés** de `develop` avant d'ouvrir la PR, s'il a avancé entre-temps :

   ```bash
   git fetch
   git merge origin/develop
   ```

4. **Vérifier** avec la checklist ci-dessous, puis pousser la branche et ouvrir une **pull request vers `develop`**.

5. **Relecture** : l'autre membre de l'équipe relit la PR, pose ses questions et l'approuve. L'auteur ne fusionne pas sa propre PR sans relecture.

6. **Fusion**, puis suppression de la branche.

Avant une échéance de rendu, `develop` est fusionnée dans `main` par une PR dédiée.

## Format des messages de commit

```
<type>: <description courte à l'impératif>
```

| Type | Usage | Exemple |
|---|---|---|
| `feat` | Nouvelle fonctionnalité | `feat: ajouter la boucle sur une prise` |
| `fix` | Correction de bug | `fix: décoder les noms de fichiers en UTF-8` |
| `test` | Ajout ou modification de tests | `test: couvrir la suppression d'une piste` |
| `docs` | Documentation | `docs: compléter le contrat d'API` |
| `refactor` | Restructuration sans changement de comportement | `refactor: extraire le calcul de durée` |
| `style` | Mise en forme, CSS | `style: espacer le titre de l'en-tête` |
| `chore` | Outillage, dépendances, configuration | `chore: mettre à jour Angular` |

Un commit regroupe **une seule** modification cohérente. Le message explique le *quoi*, et le *pourquoi* si ce n'est pas évident.

## Checklist avant d'ouvrir une pull request

- [ ] `cd backend && npm test` passe
- [ ] `cd frontend-starter && npm test` passe
- [ ] `cd frontend-starter && npm run build` réussit sans erreur
- [ ] Si l'interface ou un parcours utilisateur a changé : `node e2e/run-e2e.mjs --browsers=chromium` passe
- [ ] Le comportement a été vérifié à la main dans le navigateur, onglet Réseau compris
- [ ] Si une route de l'API a été ajoutée ou modifiée, [`API_CONTRACT.md`](API_CONTRACT.md) est à jour (méthode, URL, authentification, paramètres, corps, réponses, erreurs)
- [ ] La documentation concernée est à jour (README, [`ARCHITECTURE.md`](ARCHITECTURE.md), [`docs/`](docs/))
- [ ] Le diff ne contient aucun secret (`.env`, URI MongoDB complète, `JWT_SECRET`, token) et aucun fichier généré (`node_modules/`, `dist/`, `data/uploads/`, rapports de test)

Il n'y a pas encore d'intégration continue : cette checklist est le seul garde-fou. Voir [`docs/LIMITES.md`](docs/LIMITES.md).

## Conventions de code

Les règles détaillées se trouvent dans les fichiers `best-practices.md` de chaque partie. Les points essentiels :

### Backend ([`backend/best-practices.md`](backend/best-practices.md))

- `async`/`await`, avec une gestion explicite des erreurs. **Jamais de `catch` vide** : on journalise, puis on renvoie une réponse HTTP adaptée ou on appelle `next(error)`.
- Une requête suit le chemin route → middleware → handler → modèle Mongoose → MongoDB.
- Valider `req.params`, `req.query`, `req.body` et `req.file` avant toute requête MongoDB.
- Pour un upload : taille limitée, type contrôlé, nom de stockage aléatoire.
- Les journaux sont utiles, mais ne contiennent **jamais** de mot de passe, de token, de secret ni d'URI MongoDB.

### Frontend ([`frontend-starter/best-practices.md`](frontend-starter/best-practices.md))

- Composants standalone, `inject()`, Signals, `input()` / `output()`, `@if` / `@for`, formulaires réactifs.
- Un composant par dossier (`.ts`, `.html`, `.css` et `.spec.ts` ensemble) ; services, guards, intercepteurs et modèles dans `src/app/shared`.
- Les composants passent par un service pour tout appel HTTP.
- Accessibilité WCAG AA : libellés, focus clavier, contrastes, annonces `aria-live`.
- Couleurs uniquement par les variables de thème `--gpc-*` (`src/styles.css`), pour que le thème sombre et les couleurs d'accent s'appliquent partout. Une nouvelle interface se vérifie en thème clair **et** sombre.

### Tests

- Toute correction de bug s'accompagne, si possible, d'un test qui échouait avant la correction.
- Les tests ne dépendent ni du réseau ni d'un MongoDB existant : ils utilisent `mongodb-memory-server`, `HttpTestingController` et des doublures.

## Assistants IA

Le dépôt contient des fichiers d'instructions pour les assistants de programmation : `AGENTS.md`, `CLAUDE.md` et `GEMINI.md`, dans `backend/` et dans `frontend-starter/`. Ils rappellent aux assistants les conventions ci-dessus, le respect du contrat d'API et l'interdiction de toucher aux secrets.

Les assistants peuvent proposer du code, mais **l'auteur de la PR doit comprendre, tester et savoir expliquer chaque ligne** qu'il soumet. La relecture porte sur le code, quelle que soit la façon dont il a été écrit.
