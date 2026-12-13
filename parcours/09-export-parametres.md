# 09 · Export et paramètres

| | |
|---|---|
| **Période** | 01/12/2026 |
| **Auteur** | Pierre Mayer |
| **Branche** | `feature/export+custom` |
| **Pull request** | [#8](https://github.com/MatteoGarc/M1_Projet_Web/pull/8) |

**Commits**

- `4ac4542` (01/12) add : param + export + restyling — Pierre
- `b7869b0` (01/12) add : dynamic pagination~ — Pierre
- `7e0ac5f` (01/12) Merge branch 'develop' into feature/export+custom — Mattéo
- `4104474` (01/12) Fix broken merge — Mattéo, sur `develop` juste après la fusion

## Objectif

Compléter l'appli : pouvoir récupérer ses pistes, gérer son compte et personnaliser l'affichage.

## Ce qu'on a fait

- **L'export** : on avait fait l'import, donc il fallait l'export. Une piste peut être exportée dans son format d'origine, en MP3 ou en WAV, et plusieurs pistes d'un coup dans une archive ZIP.
- **Les paramètres du compte** : avant, pour modifier un mot de passe, il fallait aller le chercher à la main. C'est bête, donc on l'a mis dans l'appli, avec le nom et l'email.
- **Les couleurs** (thème clair ou sombre, couleur d'accent) : là, c'est juste pour le kiff.
- **La pagination adaptée à l'écran** : 4, 6 ou 10 pistes par page selon la taille de l'écran.

Pour l'export et le compte, Pierre a forcément dû toucher au backend : l'archive ZIP, les routes d'export, la suppression de compte.

## Choix et pourquoi

- **La pagination adaptée à l'écran** : c'est une idée de Pierre, qui vient d'un stage. Quelqu'un lui avait demandé pourquoi, sur un grand écran, une pagination n'affichait que 4 éléments. Mais dès qu'il en mettait plus de 5, on lui répondait que sur un écran plus petit, c'était pénible parce qu'il fallait scroller. Du coup, ici, le nombre de pistes par page s'adapte à l'écran.
- **Le ZIP écrit sans bibliothèque** : c'est un choix de Claude, pour gagner de la place, si on se souvient bien. [`ARCHITECTURE.md`](../ARCHITECTURE.md#choix-darchitecture) le justifie aussi : une centaine de lignes testées suffisent, sans dépendance de plus à maintenir.

## Problèmes rencontrés et solutions

**Le front et le back mélangés** : sur cette étape, la répartition « Pierre au front, Mattéo au back » ne tenait plus, parce qu'il fallait faire beaucoup de fonctionnalités qui touchaient aux deux. C'est ce qui a donné le gros merge du 1er décembre, puis le commit « Fix broken merge » de Mattéo pour réparer `develop`.

## Ce qu'on referait autrement

Rien de particulier.

---

[← Visualisations audio](08-visualisations.md) · [Sommaire](README.md) · [Mise en ligne →](10-deploiement.md)
