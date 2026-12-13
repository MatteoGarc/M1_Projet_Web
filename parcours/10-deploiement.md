# 10 · Mise en ligne

| | |
|---|---|
| **Période** | 06/12 → 13/12/2026 |
| **Auteur** | Pierre Mayer |
| **Branche** | `feature/deploy` |
| **Pull request** | [#9](https://github.com/MatteoGarc/M1_Projet_Web/pull/9) |
| **Version rendue** | [#10](https://github.com/MatteoGarc/M1_Projet_Web/pull/10) : `develop` → `main`, le 13/12/2026 |

**Commits**

- `a2fb9c9` (06/12) feat: servir le frontend depuis l'API et configurer le dossier des uploads
- `d6f5582` (06/12) chore: ajouter une image Docker unique (API + frontend)
- `96328f4` (06/12) feat: ajouter le script d'installation sur une VM Oracle Cloud
- `6eb2048` (06/12) docs: documenter l'hébergement sur Oracle Cloud et avec Docker
- `f1a4440` (06/12) docs: rétablir les retours à la ligne de la commande docker run
- `82ad7c1` (06/12) docs: expliquer l'ajout de l'IP publique quand la console Oracle la refuse
- `7d1eb7e` (06/12) docs: signaler l'image Oracle Linux proposée par défaut par Oracle
- `33518b5` (06/12) docs: corriger la marche à suivre quand la VM est sous Oracle Linux
- `ce88e93` (06/12) fix: empêcher les robots SSH de faire refuser les vraies connexions
- `49ff610` (13/12) update : demo account and documentation
- `eeaba6a` (13/12) fix image

## Objectif

Mettre l'appli en ligne gratuitement, pour qu'on puisse l'utiliser depuis n'importe où : <https://gpc-m1.duckdns.org>.

## Ce qu'on a fait

Au départ, Pierre savait qu'il pouvait le faire avec Azure. Mais son compte étudiant avait déjà servi l'année dernière, donc plus d'accès à l'offre gratuite. Il a alors demandé à Claude, qui a analysé le code et proposé une VM gratuite sur Oracle Cloud.

Claude a dû adapter le projet. On ne se souvient plus du détail, mais les commits le montrent : l'API sert maintenant aussi le frontend, le dossier des fichiers audio est configurable, et il y a une image Docker unique et un script d'installation pour la VM. Ensuite, Claude guidait Pierre sur tout, y compris où cliquer dans la console Oracle, parce que certaines choses, comme le choix de l'image Ubuntu, ne sont pas du tout intuitives.

## Choix et pourquoi

**Une VM plutôt qu'un hébergeur classique** : c'est Claude qui l'a analysé à partir du code. Les fichiers audio sont stockés sur le disque, il faut que le site et l'API soient à la même adresse, et le micro ne marche qu'en HTTPS. Le détail est dans [`docs/DEPLOIEMENT.md`](../docs/DEPLOIEMENT.md#pourquoi-une-vm).

## Problèmes rencontrés et solutions

- **L'image Ubuntu** : elle ne s'était pas appliquée, et la VM était partie sous Oracle Linux, l'image proposée par défaut. Impossible de la changer après coup, donc Pierre a tout recommencé une deuxième fois, et là, c'était propre.
- **Les robots SSH** : les tentatives de connexion à la VM prenaient du temps, ou étaient carrément rejetées. En cause, des robots d'Internet qui saturent le SSH de la VM. Le script d'installation règle maintenant SSH pour que ça n'arrive plus.

Ces pièges, et les autres (comme l'IP publique refusée par la console Oracle), sont expliqués dans [`docs/DEPLOIEMENT.md`](../docs/DEPLOIEMENT.md).

## Ce qu'on referait autrement

Rien de particulier.

---

[← Export et paramètres](09-export-parametres.md) · [Sommaire](README.md)
