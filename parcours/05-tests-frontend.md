# 05 · Tests du frontend et de bout en bout

| | |
|---|---|
| **Période** | 17/11 → 30/11/2026 |
| **Auteur** | Pierre Mayer |
| **Branche** | `feature/test_frontend` |
| **Pull request** | [#5](https://github.com/MatteoGarc/M1_Projet_Web/pull/5) |

**Commits**

- `7c32dbb` (17/11) add : test frontend with Playwrite
- `1a7f7fd` (30/11) Merge branch 'develop' into feature/test_frontend

## Objectif

Tester l'appli sérieusement, et en profiter pour découvrir Playwright, que Pierre avait vu passer dans des offres de stage.

## Ce qu'on a fait

Comme pour l'enregistreur, Pierre a travaillé avec Claude Code :

- **Les tests unitaires et de composants** (Vitest) : c'est Claude qui les a gérés, avec un faux Web Audio et un faux MediaRecorder pour simuler l'audio et le micro.
- **Les tests de bout en bout** (Playwright) : Pierre a demandé à Claude de vraiment ratisser large sur les navigateurs (Chromium, Firefox et WebKit), et qu'il ne reste plus rien sur le PC une fois les tests terminés. Les tests couvrent la connexion, la bibliothèque de pistes et l'enregistreur. La demande exacte, on ne s'en souvient plus.

## Choix et pourquoi

**Ne rien laisser sur le PC** : c'est une idée de Pierre. Dans plein de TD à la fac, on ne nous explique jamais comment bien fermer les services, ni quoi faire des logiciels qu'on n'utilise qu'une seule fois : on peut les désinstaller, mais il en reste des morceaux un peu partout dans des sous-répertoires. Bref, Pierre aime bien quand c'est clean.

## Problèmes rencontrés et solutions

Pas de vraie galère technique. Les deux semaines entre le premier commit et la fusion viennent de l'emploi du temps (cours qui sautent, déplacements), pas d'un blocage.

Les tests ont d'ailleurs trouvé des bugs dans l'appli, mais on ne se souvient plus lesquels.

## Ce qu'on referait autrement

Rien : on est contents du résultat, que ce soit Playwright ou les tests unitaires.

---

[← Correction des vulnérabilités](04-securite.md) · [Sommaire](README.md) · [Tests du backend →](06-tests-backend.md)
