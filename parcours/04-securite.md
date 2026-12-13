# 04 · Correction des vulnérabilités

| | |
|---|---|
| **Période** | 02/11/2026 |
| **Auteur** | Pierre Mayer |
| **Branche** | `fix/vulnerability` |
| **Pull request** | [#3](https://github.com/MatteoGarc/M1_Projet_Web/pull/3) |

**Commits**

- `9161e15` (02/11) fix vulnerabilities

## Objectif

Corriger les vulnérabilités signalées dans les dépendances du projet.

## Ce qu'on a fait

On s'en est rendu compte au début, en installant les dépendances avec `npm ci` (et pas `npm install`) : npm signalait des vulnérabilités. Sur les conseils de Claude, on a mis à jour les dépendances concernées : Angular Material et Angular CDK passent de la 22.1 à la 22.2, et d'autres dépendances changent de version dans les `package-lock.json` du front et du back.

## Problèmes rencontrés et solutions

**`npm audit fix` ne suffisait pas** : la commande n'arrivait pas à corriger les vulnérabilités, et on ne sait plus pourquoi. C'est Claude qui nous a dit de mettre à jour les dépendances à la place.

---

[← Fond animé](03-fond-anime.md) · [Sommaire](README.md) · [Tests du frontend et de bout en bout →](05-tests-frontend.md)
