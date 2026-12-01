# Frontend Angular de Guitar Practice Cloud

Application Angular 22 de Guitar Practice Cloud : authentification, bibliothèque de pistes et enregistreur multipiste.
Pour la vue d'ensemble du projet, voir le [README principal](../README.md). Pour l'architecture détaillée, voir [`ARCHITECTURE.md`](../ARCHITECTURE.md).

## Prérequis

- Node.js ≥ 22.12 et npm
- Le backend démarré sur le port 3000 (voir [`../backend`](../backend) et le [README principal](../README.md#démarrage-rapide))

## Commandes

| Commande | Effet |
|---|---|
| `npm ci` | Installe les dépendances exactes de `package-lock.json` |
| `npm start` | Serveur de développement sur <http://localhost:4200>, avec rechargement automatique. Les appels `/api/*` sont relayés vers `http://localhost:3000`. |
| `npm run build` | Build de production dans `dist/gpc/browser/` |
| `npm test` | Tous les tests unitaires et de composants (Vitest + jsdom), en une passe |
| `npm test -- --include "**/auth.service.spec.ts"` | Un seul fichier de test |
| `npm test -- --filter "AuthService"` | Seulement les tests dont le nom correspond à l'expression |

> Lancez toujours le serveur de développement avec `npm start`, et **pas** `ng serve` seul : sans `--proxy-config proxy.conf.json`, les appels à `/api` n'atteignent pas le backend.

### Proxy de développement

`proxy.conf.json` relaie `/api` vers le backend :

```json
{ "/api": { "target": "http://localhost:3000", "secure": false } }
```

Le code appelle donc toujours des URL relatives (`/api/tracks`). Il n'y a pas d'URL de serveur à configurer, et pas de souci de CORS en développement. Si le backend tourne sur un autre port, modifiez `target`.

## Structure

```
src/
├── main.ts                     Démarrage de l'application
├── index.html, styles.css      Page hôte et styles globaux
└── app/
    ├── app.config.ts           Fournisseurs globaux : routeur, HttpClient (XHR + intercepteurs)
    ├── routes.ts               Routes, guards et chargement à la demande de /record
    ├── components/             Un dossier par composant (.ts, .html, .css, .spec.ts)
    │   ├── app/                Coquille : en-tête, navigation, <router-outlet>
    │   ├── login-page/  register-page/  profile-page/
    │   ├── tracks-page/        Bibliothèque : liste paginée, import, lecture, suppression
    │   ├── track-card/         Carte d'une piste
    │   ├── recorder-page/      Enregistreur (chargé à la demande)
    │   ├── take-editor/        Réglages d'une prise (composant de présentation)
    │   ├── waveform/           Forme d'onde sur <canvas>
    │   ├── confirm-dialog/     Dialogue de confirmation générique (Material)
    │   └── shader-background/  Fond animé WebGL
    └── shared/
        ├── audio/              Moteur audio : capture, circuit d'effets, lecture, mixage, MP3
        ├── services/           AuthService, TrackService, AudioInputService, NotificationService
        ├── interceptors/       Ajout du JWT, gestion des 401
        ├── guards/             authGuard, unsavedChangesGuard
        ├── models/             Interfaces TypeScript (User, Track, Page, Take…)
        ├── validators/         Validation des fichiers audio avant l'upload
        ├── pipes/              FileSizePipe (octets → « 1,4 Mo »)
        ├── utils/              Messages d'erreur HTTP, état d'upload
        └── testing/            Faux MediaRecorder et fausse Web Audio API pour les tests
```

Le rôle de chaque module audio et les choix techniques (XHR pour la progression de l'upload, lecture par Blob, Signals…) sont expliqués dans [`ARCHITECTURE.md`](../ARCHITECTURE.md), section « Frontend ».

## Conventions de code

Les règles complètes sont dans [`best-practices.md`](best-practices.md) et [`AGENTS.md`](AGENTS.md). En résumé :

- **Composants standalone**, `inject()` pour l'injection, **Signals** et `computed()` pour l'état, `input()` / `output()` pour les entrées et sorties.
- Syntaxe de contrôle native : `@if`, `@for`, `@switch`. Formulaires réactifs.
- **Un composant par dossier**, avec son `.ts`, son `.html`, son `.css` et son `.spec.ts` côte à côte. Une classe par fichier TypeScript.
- Les services, guards, intercepteurs et modèles vont dans `src/app/shared`.
- **Les composants n'appellent jamais `HttpClient`** directement : ils passent par un service.
- Blocs `subscribe({ next, error })` explicites aux frontières (action de l'utilisateur, appel HTTP), pour suivre le comportement dans la console.
- Accessibilité WCAG AA : libellés, focus clavier, contrastes, régions `aria-live` pour les messages.
- Aucun secret dans le code : le seul secret côté client est le JWT de l'utilisateur, stocké dans `localStorage` sous la clé `gpc_token`.
- Toute modification d'une route de l'API passe par une mise à jour de [`API_CONTRACT.md`](../API_CONTRACT.md).

## Tests

Les tests utilisent **Vitest** dans **jsdom**, à travers le builder `@angular/build:unit-test`.

- **Appels HTTP** : simulés avec `HttpTestingController`. Aucun backend n'est nécessaire.
- **API audio du navigateur** (`MediaRecorder`, `AudioContext`…) : absentes de jsdom, elles sont remplacées par les doublures de `shared/testing/`.
- **Parcours complets** dans un vrai navigateur : voir les tests de bout en bout dans [`../e2e`](../e2e/README.md).

Après une modification, lancez `npm test` et `npm run build`, puis vérifiez le comportement dans le navigateur (onglet Réseau des outils de développement).
