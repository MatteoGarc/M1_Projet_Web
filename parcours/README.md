# Notre parcours de développement

Ce dossier raconte comment on a construit Guitar Practice Cloud, étape par étape. Chaque fichier correspond à une étape du projet, c'est-à-dire en général à une branche Git et à sa pull request, dans l'ordre chronologique. Pour chacune, on explique ce qu'on voulait faire, ce qu'on a fait, nos choix, et les problèmes rencontrés.

## Frise chronologique

| Date | Étape | Auteur | Branche | Pull request |
|---|---|---|---|---|
| 19/10/2026 | [Démarrage du projet](01-demarrage.md) | Mattéo, Pierre | `main`, `develop` | — |
| 19/10/2026 | [Enregistreur multipiste et export MP3](02-enregistreur-mp3.md) | Pierre | `feature/make_mp3` | [#1](https://github.com/MatteoGarc/M1_Projet_Web/pull/1) |
| 19/10/2026 | [Fond animé](03-fond-anime.md) | Mattéo | `feature/background` | [#2](https://github.com/MatteoGarc/M1_Projet_Web/pull/2) |
| 02/11/2026 | [Correction des vulnérabilités](04-securite.md) | Pierre | `fix/vulnerability` | [#3](https://github.com/MatteoGarc/M1_Projet_Web/pull/3) |
| 17/11 → 30/11/2026 | [Tests du frontend et de bout en bout](05-tests-frontend.md) | Pierre | `feature/test_frontend` | [#5](https://github.com/MatteoGarc/M1_Projet_Web/pull/5) |
| 30/11/2026 | [Tests du backend](06-tests-backend.md) | Mattéo | `feature/test_backend` | [#4](https://github.com/MatteoGarc/M1_Projet_Web/pull/4) |
| 01/12/2026 | [Documentation](07-documentation.md) | Pierre | `docs` | [#6](https://github.com/MatteoGarc/M1_Projet_Web/pull/6) |
| 01/12/2026 | [Visualisations audio](08-visualisations.md) | Mattéo | `feature/shader_animation` | [#7](https://github.com/MatteoGarc/M1_Projet_Web/pull/7) |
| 01/12/2026 | [Export et paramètres](09-export-parametres.md) | Pierre | `feature/export+custom` | [#8](https://github.com/MatteoGarc/M1_Projet_Web/pull/8) |
| 06/12 → 13/12/2026 | [Mise en ligne](10-deploiement.md) | Pierre | `feature/deploy` | [#9](https://github.com/MatteoGarc/M1_Projet_Web/pull/9) |
| 13/12/2026 | Version rendue (`develop` → `main`) | Pierre | `develop` | [#10](https://github.com/MatteoGarc/M1_Projet_Web/pull/10) |

## Notre organisation

- **La répartition** : Pierre au front, Mattéo au back. Ça a tenu la plupart du temps, sauf pour l'export et les paramètres, qui touchaient aux deux (voir l'[étape 09](09-export-parametres.md)).
- **La communication** : surtout en cours, en face à face, c'est toujours mieux. Parfois sur Discord.
- **Git** : on avait déjà nos habitudes du BUT, où on a fait beaucoup de projets ensemble. Une branche `main` pour la version rendue, une branche `develop` pour l'intégration, et une branche par fonctionnalité, fusionnée par pull request (les conventions sont dans [`CONTRIBUTING.md`](../CONTRIBUTING.md)). D'habitude, on fusionne petit à petit : le gros merge du 1er décembre, c'était surtout par manque de temps.
- **Le rythme** : on a suivi celui de la fac. Quand il y avait des évaluations, elles passaient en priorité, d'où des trous parfois assez gros entre les commits, et des grosses journées comme le 19 octobre ou le 1er décembre.
- **L'IA** : sur les conseils du prof, Pierre a beaucoup travaillé avec Claude Code (l'enregistreur, les tests, la doc, la mise en ligne). Les fichiers de contexte pour les IA étaient là dès le premier jour, à la demande du prof (voir l'[étape 01](01-demarrage.md)).
