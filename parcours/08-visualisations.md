# 08 · Visualisations audio

| | |
|---|---|
| **Période** | 01/12/2026 |
| **Auteur** | Mattéo Garcin |
| **Branche** | `feature/shader_animation` |
| **Pull request** | [#7](https://github.com/MatteoGarc/M1_Projet_Web/pull/7) |

**Commits**

- `353c20e` (01/12) Add interactive shader
- `5a27557` (01/12) Upgrade interactive shader
- `64ce17b` (01/12) Add new shader and upgrade shader
- `a78559a` (01/12) Fix audit

## Objectif

Après la présentation des différents shaders par le professeur, je voulais expérimenter les visualisations ISF et Butterchurn et les faire réagir à la musique de l'application.

## Ce qu'on a fait

Je n'ai écrit aucun des huit shaders ISF moi-même : ils ont tous été réalisés par l'IA. Elle a également réalisé l'intégration audio. Comme pour mes autres contributions, je lui ai demandé des spécifications avant de passer au code pour vérifier la solution proposée.

Les documents associés sont la [spécification des visualisations audio](../specification_shaders_audio.md), la [spécification des améliorations des réactions musicales](../specification_ameliorations_shaders_audio.md) et le [rapport d'intégration](../rapport_shaders_audio.md). Le fonctionnement et les licences sont détaillés dans [VISUALIZERS.md](../frontend-starter/VISUALIZERS.md).

## Choix et pourquoi

ISF et Butterchurn étaient l'occasion d'expérimenter les technologies présentées par le professeur. Les shaders ISF générés pour le projet et les presets MilkDrop utilisés avec Butterchurn sont deux éléments distincts.

Pour réagir à la musique sans passer par le micro, le code récupère directement le son du lecteur HTML avec `AudioContext.createMediaElementSource()`. Dans [AudioAnalysisService](../frontend-starter/src/app/shared/services/audio-analysis.service.ts), cette source est reliée à un `AnalyserNode`, puis à la sortie audio. L'analyse fournit le spectre des fréquences et la forme d'onde, ainsi que des mesures de graves, médiums, aigus, énergie et attaques. Les visualisations utilisent ces données pour animer le rendu. Pour ISF, [le moteur de rendu](../frontend-starter/src/app/shared/audio/isf-renderer.ts) transmet notamment le spectre et la forme d'onde sous forme de textures aux shaders. Aucun accès au microphone n'est nécessaire pour cette analyse.

## Problèmes rencontrés et solutions

Le principal problème concernait les dépendances : en lançant `npm audit`, je voyais des vulnérabilités de sévérité élevée. Le commit « Fix audit » visait à les corriger. En dehors de ce problème, cette partie s'est bien passée.

## Ce qu'on referait autrement

Je n'ai pas identifié de changement particulier à faire avec le recul sur cette partie.


---

[← Documentation](07-documentation.md) · [Sommaire](README.md) · [Export et paramètres →](09-export-parametres.md)
