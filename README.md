# Guitar Practice Cloud

Projet de Master 1, module de développement Web (Université Côte d'Azur), par **Pierre Mayer** et **Mattéo Garcin**.

| | |
|---|---|
| **Site en ligne** | <https://gpc-m1.duckdns.org> (compte de démonstration : `demo@example.com` / `Demo1234!`) |
| **Code source** | <https://github.com/MatteoGarc/M1_Projet_Web> |
| **Vidéo** | <https://youtu.be/7Ygv90-w9hc> |
| **Documentation technique** | [`PRESENTATION.md`](PRESENTATION.md) : fonctionnalités, installation, tests, technologies |
| **Parcours de développement** | [`parcours/`](parcours/README.md) : le projet étape par étape |

## Pourquoi ce projet

Pour être honnêtes, personne ne joue de la guitare dans l'équipe ! Le point de départ, c'est le projet que le prof nous a montré en TP : il nous a fait découvrir les shaders, le partage des données côté backend, etc. On vient tous les deux du BUT informatique, donc on est forcément très tournés vers la technique, et un peu moins vers l'imagination d'un produit sorti de nulle part. Du coup, on a repris ce projet et on l'a amélioré, en profitant de l'occasion pour tester des choses nouvelles pour nous, comme les shaders ou Playwright pour les tests.

### Pourquoi un enregistreur multipiste

En reprenant les TP, il nous manquait des choses. On s'est mis dans la peau de quelqu'un qui voudrait vraiment utiliser l'appli : stocker ses backing tracks, c'est bien, mais un musicien a aussi envie de composer dessus. D'où l'enregistreur multipiste, pour enregistrer ses propres prises directement par-dessus.

On avait d'autres idées, mais les évaluations de la fac ne nous ont pas laissé le temps de les faire (voir [plus bas](#les-idées-quon-na-pas-eu-le-temps-de-faire)).

### Ce qu'on voulait essayer

- **Playwright** : Pierre s'occupait du front, et il avait vu Playwright passer dans des offres de stage l'année dernière. Ce projet était le bon moment pour s'y mettre.
- **Des shaders qui réagissent à la musique** : c'est ce que Mattéo voulait essayer, avec les shaders ISF et les presets MilkDrop (via Butterchurn).
- **Le responsive** : on a fait très attention à l'affichage sur téléphone. Par expérience, on a déjà vu des sites franchement horribles sur mobile, et on ne voulait pas faire pareil.
- **Git et GitHub** : rien de nouveau de ce côté-là, on avait déjà nos habitudes du BUT, où on a fait beaucoup de projets ensemble.
- **Claude relié à GitHub** : même si ce n'est pas du code, Pierre voulait voir ce que ça donne de relier Claude (l'assistant IA) à GitHub. Au final, ça l'ajoute surtout comme contributeur du dépôt. On n'a peut-être pas vu tout ce que ça permet, mais pour l'instant, c'est sans plus.

## L'application en quelques mots

Guitar Practice Cloud sert à garder ses musiques en ligne, pour les avoir toujours avec soi. Et sans payer d'abonnement : tout tourne sur des services gratuits (hébergement Oracle Cloud, nom de domaine DuckDNS), ce qui suffit tant que ça reste entre nous. Pour ceux qui font de la musique, l'enregistreur permet en plus de composer un minimum directement dessus, dans le navigateur.

Le détail des fonctionnalités est dans [`PRESENTATION.md`](PRESENTATION.md).

## Les parties remarquables

### Des tests de bout en bout qui ne laissent aucune trace

L'idée, c'était de ne rien laisser traîner sur le PC qui fait tourner les tests, tout en étant très larges sur les navigateurs : Chromium, Firefox et WebKit (le moteur de Safari), quitte à ce que ça prenne plus de temps. Le lanceur installe tout ce dont il a besoin dans un dossier temporaire, le supprime à la fin, puis vérifie que le PC est bien revenu à son état initial.

À voir : [`e2e/run-e2e.mjs`](e2e/run-e2e.mjs) et [`e2e/README.md`](e2e/README.md).

### Des visualisations qu'on ne connaissait pas

C'était tout nouveau pour nous : c'est le prof qui nous a présenté ça en privé, on ne connaissait pas du tout. Ce n'était pas trop dur, vu qu'on s'appuie sur du travail déjà fait (les moteurs Butterchurn et ISF, les presets MilkDrop) : il faut évidemment l'implémenter, mais on ne part pas de zéro. Par contre, ça nous a fait un petit déclic, genre « ok, maintenant on peut faire ça sans être des experts ». Et avec une IA en plus, ça se fait rapidement.

À voir : [`frontend-starter/VISUALIZERS.md`](frontend-starter/VISUALIZERS.md).

### Expérimenter les shaders et isoler les tests du backend

Mattéo a commencé par un fond animé après la présentation des shaders par le professeur, puis a expérimenté ISF et Butterchurn pour les visualisations audio. Il a fait des recherches et demandé à une IA de réaliser le code, en passant d'abord par des spécifications pour vérifier les propositions. L'IA a également écrit les tests du backend : `node:test` permet de les lancer sans démarrage manuel de l'application, et MongoDB en mémoire les isole de la vraie base.

À voir : [fond animé](parcours/03-fond-anime.md), [tests backend](parcours/06-tests-backend.md) et [visualisations audio](parcours/08-visualisations.md).

### Un enregistreur qui tient dans le navigateur

L'enregistrement, le mixage et l'encodage en MP3 se font entièrement dans le navigateur. On trouve ça malin : quelqu'un qui n'a rien d'installé, ou qui débute, a déjà une bonne base pour composer, juste avec son navigateur.

À voir : [`frontend-starter/src/app/shared/audio/`](frontend-starter/src/app/shared/audio/) (notamment `take-recorder.ts`, `render-mix.ts` et `mp3-encoder.ts`).

## Les problèmes rencontrés

Pas de gros drame technique, au final : nos vrais problèmes, c'était surtout le temps, et la découverte d'outils qu'on ne connaissait pas.

- **Le temps et l'organisation** : on a dû suivre le rythme de la fac. Quand il y avait des évaluations, elles passaient en priorité, d'où des trous parfois assez gros entre les commits. Par exemple, entre l'emploi du temps du master, les cours de web qui sautent et les déplacements, les tests du frontend ont mis deux semaines entre le premier commit et la fusion.
- **Les merges** : pour gagner un maximum de temps, on a développé plusieurs fonctionnalités en même temps, quitte à déboguer au moment du merge. C'est ce qui s'est passé le 1er décembre : trois branches fusionnées le même jour, puis un commit « Fix broken merge » pour réparer `develop`. Rien de grave.
- **La mise en ligne** : ce sont les aléas de la découverte. Pierre ne savait pas trop comment naviguer dans l'interface d'Oracle Cloud. Il a fini par tout recommencer une deuxième fois, et là, c'était propre. Les pièges rencontrés (l'IP publique refusée par la console, l'image Oracle Linux proposée par défaut, les robots SSH) sont maintenant expliqués dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md).
- **Les vulnérabilités** : c'était un problème de versions des librairies. La correction a consisté à mettre à jour des dépendances, côté frontend comme côté backend, notamment Angular Material et Angular CDK (de la 22.1 à la 22.2).
- **La synchronisation des prises** dans l'enregistreur : rien de spécial à en dire, ça a surtout pris du temps.

Les données locales du backend ont aussi été supprimées pendant la création des tests, ce qui empêchait de lire les musiques. Mattéo les a restaurées depuis une sauvegarde ; une nouvelle exécution des tests n'a pas reproduit le problème. L'origine de la suppression reste incertaine ([détails](parcours/06-tests-backend.md)). Pour les visualisations, le principal obstacle a été les vulnérabilités signalées par `npm audit`, que le commit « Fix audit » visait à corriger ([détails](parcours/08-visualisations.md)).

## Ce qu'on a appris

Pour Mattéo, ces contributions ont été l'occasion de découvrir les shaders et l'analyse du son du lecteur avec Web Audio, sans passer par le micro. Il a aussi pris l'habitude de demander une spécification à l'IA avant le code pour vérifier la solution proposée. Il aurait aimé essayer davantage de shaders pour le fond animé : voir le [fond animé](parcours/03-fond-anime.md), les [tests backend](parcours/06-tests-backend.md) et les [visualisations](parcours/08-visualisations.md).

- **Playwright**, sans hésiter : c'est ce qu'on retient le plus de ce projet.
- **Le réflexe d'aller voir ce que le navigateur sait déjà faire** : des API web comme Web Audio, qu'on pourra ressortir pour d'autres sujets. Dans la même idée, Pierre compte aussi regarder les WebContainers à l'avenir (la techno de StackBlitz qui fait tourner Node.js directement dans le navigateur).
- **Oracle Cloud** : c'est sympa, mais on a utilisé l'offre gratuite. On ne pense pas le réutiliser en stage, plutôt dans un autre projet universitaire.
- **Docker** : on le connaissait déjà, et on l'utilise dès qu'il y a un environnement à déployer.

## Ce qu'on referait autrement

- **L'organisation** : c'est sûr que si on avait connu à l'avance le calendrier des évaluations, on aurait peut-être fait de meilleures choses. Mais bon, pas grave.
- **Les merges** : d'habitude, on fusionne petit à petit. Le gros merge des trois branches le 1er décembre, c'était surtout par manque de temps.
- **Les choix techniques** : aucun regret. L'ignorant est heureux !

## Les idées qu'on n'a pas eu le temps de faire

Entre les évaluations de la fac et le reste, certaines idées sont restées dans les cartons :

- **Décortiquer un morceau importé** : une sorte de reverse engineering de la musique, qui détecterait les différentes pistes d'un morceau pour pouvoir les remixer (ce qu'on appelle la séparation de sources). Il faudrait par contre regarder de près la question des droits d'auteur.
- **Des dossiers dans la bibliothèque** : aujourd'hui, toutes les pistes sont dans une seule grande liste, et au bout d'un moment on ne sait plus où on en est. Un vrai système de dossiers, stocké en base de données, réglerait ça.
- **Un côté réseau social** : des relations entre les comptes, avec du partage de pistes.

## Qui a fait quoi

- **Pierre** : le code de base, l'enregistreur multipiste et l'export MP3, la correction des vulnérabilités, les tests de bout en bout avec Playwright, l'export et les paramètres, la pagination adaptée à l'écran, et la mise en ligne (Docker, Oracle Cloud).
- **Mattéo** : l'initialisation du dépôt, le fond animé en WebGL, les visualisations audio (Butterchurn, shaders ISF) et les tests du backend.

Le détail, étape par étape, est dans le [parcours de développement](parcours/README.md).
