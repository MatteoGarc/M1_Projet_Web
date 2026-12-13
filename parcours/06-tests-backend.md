# 06 · Tests du backend

| | |
|---|---|
| **Période** | 30/11/2026 |
| **Auteur** | Mattéo Garcin |
| **Branche** | `feature/test_backend` |
| **Pull request** | [#4](https://github.com/MatteoGarc/M1_Projet_Web/pull/4) |

**Commits**

- `4cacb9b` (30/11) Add test backend

## Objectif

Je voulais pouvoir lancer les tests du backend sans démarrer manuellement l'application, tout en évitant de modifier notre vraie base de données.

## Ce qu'on a fait

J'ai demandé à une IA d'écrire les tests, puis je les ai lancés. Comme pour le fond animé, je lui ai d'abord demandé une spécification afin de vérifier ce qu'elle allait faire avant de passer au code.

La [spécification des tests](../specification_tests_backend.md) présente le périmètre prévu, et le [rapport des tests](../rapport_tests_backend.md) décrit les travaux et résultats consignés, notamment des corrections de pagination. Les commandes et le fonctionnement de la suite sont détaillés dans [backend/TESTING.md](../backend/TESTING.md).

## Choix et pourquoi

J'ai retenu `node:test` pour exécuter les tests sans lancement manuel de l'application. MongoDB en mémoire permet d'utiliser une base isolée pour les tests et de ne pas toucher à notre vraie base de données.

## Problèmes rencontrés et solutions

Pendant la création des tests, les données locales présentes dans le backend ont été supprimées. Cela empêchait ensuite de lire les musiques dans l'application. Heureusement, j'avais une sauvegarde et j'ai pu restaurer ces données.

J'ai relancé les tests pour vérifier si cela se reproduisait : les données n'ont pas été supprimées et tout fonctionnait correctement. Je soupçonne une suppression par l'IA pendant son travail de création des tests, mais je n'en ai aucune certitude. Je n'ai pas retrouvé ce comportement dans le code final lors de cette nouvelle exécution.

## Ce qu'on referait autrement

Le résultat final m'a satisfait et je ne changerais pas l'approche retenue.


---

[← Tests du frontend et de bout en bout](05-tests-frontend.md) · [Sommaire](README.md) · [Documentation →](07-documentation.md)
