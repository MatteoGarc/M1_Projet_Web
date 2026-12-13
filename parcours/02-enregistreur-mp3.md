# 02 · Enregistreur multipiste et export MP3

| | |
|---|---|
| **Période** | 19/10/2026 |
| **Auteur** | Pierre Mayer |
| **Branche** | `feature/make_mp3` |
| **Pull request** | [#1](https://github.com/MatteoGarc/M1_Projet_Web/pull/1) |

**Commits**

- `1b2099e` (19/10) add record feature

## Objectif

Ajouter ce qui nous manquait dans les TP : pouvoir composer, en enregistrant ses propres prises par-dessus ses backing tracks.

## Ce qu'on a fait

Pierre a développé l'enregistreur avec Claude Code (abonnement Pro), sur les conseils du prof, pendant les 2 h de cours. Claude a écrit toute la fonctionnalité d'un coup, environ 2 000 lignes : la page d'enregistrement, l'éditeur de prises, le moteur audio, l'encodeur MP3 et la protection contre la perte d'un enregistrement non sauvegardé. Du coup, on ne saurait pas dire dans quel ordre les morceaux ont été construits.

Derrière, Pierre a retesté le tout à la main, directement dans l'interface.

## Choix et pourquoi

- **Claude Code** : sur les conseils du prof.
- **Une vérification à la main** : ce n'est pas le meilleur moyen de vérifier le travail d'une IA, mais à ce moment-là, on n'avait pas encore vu en cours comment bien le faire, avec une vraie procédure. Les tests de bout en bout sont venus plus tard, à l'[étape 05](05-tests-frontend.md).
- **lamejs pour l'encodage MP3** : on ne s'est pas vraiment posé la question, et on n'a pas regardé d'autres options.

## Problèmes rencontrés et solutions

**Le micro** : au début, l'enregistrement ne marchait pas, tout simplement parce que Pierre ne sélectionnait pas le bon micro sur le PC.

## Ce qu'on referait autrement

Rien de particulier.

---

[← Démarrage du projet](01-demarrage.md) · [Sommaire](README.md) · [Fond animé →](03-fond-anime.md)
