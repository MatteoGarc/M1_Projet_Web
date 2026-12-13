# Guide utilisateur

Ce guide présente l'utilisation de Guitar Practice Cloud : création du compte, bibliothèque de pistes, export de votre musique, enregistrement d'un morceau en plusieurs prises et personnalisation de l'application.

**Sommaire**

1. [Avant de commencer](#1-avant-de-commencer)
2. [Créer un compte et se connecter](#2-créer-un-compte-et-se-connecter)
3. [La bibliothèque de pistes](#3-la-bibliothèque-de-pistes)
4. [Importer un fichier audio](#4-importer-un-fichier-audio)
5. [Supprimer une piste](#5-supprimer-une-piste)
6. [Exporter de la musique](#6-exporter-de-la-musique)
7. [Enregistrer un morceau](#7-enregistrer-un-morceau)
8. [Les paramètres](#8-les-paramètres)
9. [Accessibilité](#9-accessibilité)

---

## 1. Avant de commencer

| Besoin | Détail |
|---|---|
| **Navigateur** | Une version récente de Chrome, Edge ou Firefox. Safari fonctionne, mais l'enregistreur n'y est pas testé automatiquement. |
| **Adresse sécurisée** | Le navigateur n'autorise le micro que sur `https://…` ou `http://localhost`. |
| **Micro ou carte son** | Uniquement pour l'enregistreur. Une interface audio USB permet de brancher directement une guitare. |
| **Casque** | Conseillé pour enregistrer en écoutant les autres prises : sans casque, le micro réenregistre ce que jouent les haut-parleurs. |

---

## 2. Créer un compte et se connecter

![Page de connexion](images/01-connexion.png)

- **Créer un compte** (lien en haut à droite) : saisissez un nom (2 caractères minimum), un email et un mot de passe de **8 caractères minimum**. Vous êtes ensuite connecté et arrivez sur votre bibliothèque.
- **Connexion** : saisissez votre email et votre mot de passe. Vous arrivez sur votre bibliothèque.
- **Paramètres** (lien en haut à droite) : votre nom, votre email, votre mot de passe et l'apparence de l'application (voir [Les paramètres](#8-les-paramètres)).
- **Déconnexion** : bouton en haut à droite.

La barre du haut reste visible quand vous faites défiler la page : la navigation et la déconnexion sont toujours à portée de main.

Une session dure **2 heures**. Une fois ce délai écoulé, la prochaine action vous renvoie vers la page de connexion.

> Un compte de démonstration existe sur toute installation neuve : `demo@example.com` / `Demo1234!`. La page de connexion propose déjà son email : il reste à taper le mot de passe.

---

## 3. La bibliothèque de pistes

![Bibliothèque de pistes, avec une piste en cours de lecture](images/02-bibliotheque.png)

La page **Backing tracks** rassemble vos pistes, de la plus récente à la plus ancienne. Vous ne voyez que vos propres pistes.

Le **nombre de pistes par page s'adapte à votre écran** :

| Écran | Pistes par page |
|---|---|
| Téléphone (moins de 720 px de large) | 4, sur une colonne |
| Tablette, ordinateur portable | 6, sur deux colonnes |
| Grand écran (1440 px de large et plus) | 10, sur deux colonnes |

Si vous tournez votre téléphone ou redimensionnez la fenêtre, la liste s'adapte aussitôt, et la première piste affichée reste à l'écran. Vous pouvez aussi choisir un nombre fixe (5, 10 ou 20) dans les [Paramètres](#8-les-paramètres).

Chaque carte affiche le titre, le nom du fichier d'origine, le format (MP3, WAV, OGG ou M4A), la taille et la date d'ajout.

| Action | Effet |
|---|---|
| **▶ Lire** | Télécharge la piste puis la joue dans le lecteur **En cours de lecture**, au-dessus de la liste. Le bouton affiche « Chargement » pendant le téléchargement, qui peut prendre quelques secondes pour un gros fichier. |
| **⤓ Exporter** | Télécharge la piste, dans son format d'origine ou convertie en MP3 ou en WAV (voir [Exporter de la musique](#6-exporter-de-la-musique)). |
| **Sélectionner des pistes** · **Tout exporter (ZIP)** | Exportent plusieurs pistes, ou toute la bibliothèque, dans une archive ZIP. |
| **Précédent / Suivant** | Change de page. L'indicateur « Page 1 / 2 » donne votre position. |
| **Actualiser** | Recharge la liste depuis le serveur, par exemple après un ajout fait depuis un autre onglet. |

### Les visualisations

![Visualisation Butterchurn pendant la lecture, et catalogue des visuels](images/16-visualisations.png)

En haut de la bibliothèque, des visuels animés réagissent à la piste que vous écoutez : graves, médiums, aigus et attaques de la musique. Ils n'utilisent pas le micro, et rien n'est envoyé au serveur.

| Réglage | Effet |
|---|---|
| **Visualisation** | **Fond réactif** (par défaut : le fond de la page s'anime), **Butterchurn** (17 presets inspirés de MilkDrop), **ISF** (8 shaders créés pour le projet), ou **Désactivé**. Butterchurn et ISF s'affichent dans un panneau, et s'animent dès qu'une piste est en lecture. |
| **Preset** / **Shader** | Choisit le visuel dans le mode Butterchurn ou ISF. |
| **Changer toutes les 30 s** | Butterchurn uniquement : passe d'un preset à l'autre avec un fondu. |
| **Détail** | ISF uniquement : finesse des motifs. |
| **Intensité** | Force des effets : à zéro, le fond réactif et les shaders ISF ne réagissent plus à la musique. Pour Butterchurn, elle règle l'opacité du visuel. |
| **Sensibilité** | Réaction plus ou moins vive aux variations de la musique, sans changer le volume. |
| **Réglages par défaut** | Remet l'intensité et la sensibilité à leur valeur de départ. |
| **Suspendre les visuels / Reprendre les visuels** | Arrête ou relance l'animation sans interrompre la musique. Le choix est mémorisé (même réglage que dans les Paramètres). |
| **Vue immersive** | Affiche le panneau en plein écran. **Échap** ou **Fermer la vue immersive** pour revenir. |

Le **Catalogue des visuels** (à déplier) montre une image de chacun des 25 visuels. Filtrez-les par **ambiance** (calme ou énergique), ajoutez-les à vos **favoris** (mémorisés dans ce navigateur), puis cliquez sur **Afficher** pour en lancer un.

> Si votre système demande de réduire les animations, les visuels restent coupés. Sur un ordinateur sans carte graphique, ils peuvent ralentir la page : suspendez-les.

---

## 4. Importer un fichier audio

![Formulaire d'import après un envoi réussi](images/03-import.png)

1. **Titre** (facultatif, 120 caractères maximum). S'il est vide, le nom du fichier sert de titre.
2. **Fichier audio** : MP3, WAV, OGG ou M4A, **25 Mo maximum**. Le fichier est vérifié avant l'envoi : un format refusé ou un fichier trop lourd est signalé immédiatement, sans rien envoyer.
3. **Envoyer**. Une barre de progression indique le pourcentage envoyé. Une fois à 100 %, le message « Fichier transmis, enregistrement par le serveur… » s'affiche quelques instants.
4. Un message confirme l'ajout et la piste apparaît en tête de liste.

> Évitez les accents et les caractères spéciaux dans le **nom du fichier** : ils peuvent s'afficher déformés (voir [les limites connues](LIMITES.md)). Le **titre**, lui, peut en contenir sans problème.

---

## 5. Supprimer une piste

![Confirmation avant suppression](images/04-suppression.png)

Le bouton **Supprimer** d'une carte ouvre une confirmation. **La suppression est définitive** : la piste et son fichier audio sont effacés du serveur. Un message confirme la suppression.

---

## 6. Exporter de la musique

Toute piste de la bibliothèque peut être récupérée sur votre ordinateur, seule ou avec d'autres.

### Une piste, dans le format de votre choix

![Boîte d'export d'une piste, format MP3 choisi](images/10-export-piste.png)

1. Cliquez sur **⤓ Exporter** sur la carte de la piste.
2. Choisissez le **format** :

   | Format | Quand le choisir |
   |---|---|
   | **Format d'origine** | Le fichier exactement tel que vous l'avez importé, sans aucune perte. Choix par défaut. |
   | **MP3 – 192 kbit/s** | Léger (environ 1,4 Mo par minute) et lisible partout : téléphone, voiture, lecteur multimédia. Réencoder une piste qui est déjà un MP3 dégrade légèrement le son : la boîte vous le signale. |
   | **WAV – 16 bits** | Non compressé (environ 10 Mo par minute), idéal pour l'ouvrir dans un logiciel de musique (Audacity, Reaper, GarageBand…). |

3. Modifiez si besoin le **nom du fichier**. Il est prérempli avec le titre de la piste, et l'extension s'adapte au format choisi.
4. Cliquez sur **Exporter**. La piste est téléchargée, puis convertie si nécessaire, avec une barre de progression pour chaque étape. Le navigateur propose ensuite d'enregistrer le fichier.

La conversion se fait **dans votre navigateur** : rien n'est modifié sur le serveur, et la piste de la bibliothèque reste intacte. Pendant l'export, seul le bouton **Annuler** ferme la boîte, pour qu'un appui sur Échap n'interrompe pas le travail par accident.

> Le format proposé par défaut se règle dans **Paramètres → Bibliothèque**.

### Plusieurs pistes, ou toute la bibliothèque, dans une archive ZIP

![Mode sélection : deux pistes cochées](images/11-export-selection.png)

Sous le titre **Mes pistes** :

- **Tout exporter (ZIP)** télécharge toute votre bibliothèque ;
- **Sélectionner des pistes** fait apparaître une case sur chaque carte. Cochez les pistes voulues : la sélection est conservée quand vous changez de page. **Cocher toute la page** coche d'un coup les pistes affichées. Cliquez ensuite sur **Exporter la sélection (ZIP)**, puis sur **Terminer la sélection** pour revenir à l'affichage normal.

Une barre de progression suit la préparation puis le téléchargement de l'archive. **Annuler l'export** l'interrompt. L'archive, nommée par exemple `guitar-practice-cloud-2026-12-01.zip`, contient :

```
guitar-practice-cloud-2026-12-01.zip
├── pistes/
│   ├── Blues en La – 90 BPM.wav
│   ├── Ma première compo.mp3
│   └── …
└── bibliotheque.csv
```

- les pistes dans leur **format d'origine**, nommées d'après leur titre (« Titre (2).mp3 » si deux pistes portent le même titre) ;
- **`bibliotheque.csv`**, un tableau qui s'ouvre directement dans Excel ou LibreOffice : fichier, titre, nom d'origine, format, taille, date d'ajout et statut de chaque piste.

> Une piste dont le fichier a disparu du serveur est signalée dans `bibliotheque.csv` (« fichier introuvable sur le serveur ») et par un message, sans bloquer l'export des autres.

---

## 7. Enregistrer un morceau

L'enregistreur s'ouvre avec le bouton **● Ouvrir l'enregistreur** de la bibliothèque. Il permet de construire un morceau **prise par prise** (rythmique, puis mélodie, puis voix…), de retoucher chaque prise, puis de sauvegarder le mélange en MP3 dans votre bibliothèque.

Tout le travail se fait dans votre navigateur : rien n'est envoyé au serveur avant la sauvegarde.

### Étape 1 et 2 : choisir l'entrée et enregistrer une prise

![Entrée audio et enregistrement en cours](images/05-enregistrement.png)

**Entrée audio**

1. Cliquez sur **Autoriser le micro** et acceptez la demande du navigateur.
2. **Source** : choisissez le micro, la carte son ou l'interface guitare. La liste se met à jour si vous branchez un appareil.
3. **Réduction de bruit et d'écho** : à cocher pour la voix, à **laisser décochée pour un instrument**, car elle déforme le son.
4. Le **niveau d'entrée** doit bouger quand vous jouez. Si « **Saturation !** » s'affiche, baissez le volume d'entrée (sur la carte son ou dans les réglages du système) : un son saturé est distordu.

**Enregistrement**

| Bouton | Effet |
|---|---|
| **● Enregistrer** | Démarre une nouvelle prise |
| **⏸ Pause / ▶ Reprendre** | Met en pause sans couper la prise. Le passage en pause n'est pas enregistré. |
| **■ Arrêter** | Termine la prise. Après un court « Préparation de la prise… », elle apparaît dans la liste sous le nom « Prise 1 », « Prise 2 »… |

Le chronomètre indique la durée réellement enregistrée, sans les pauses.

**Écouter les autres prises pendant l'enregistrement** : cochez cette case pour jouer par-dessus les prises déjà enregistrées. Utilisez alors un casque.

### Étape 3 : retoucher les prises

![Liste des prises avec l'éditeur et les effets](images/06-prises.png)

Chaque prise a sa couleur et sa forme d'onde. **Les modifications ne détruisent jamais le son enregistré** : vous pouvez revenir en arrière à tout moment, par exemple avec « Tout garder ».

| Réglage | Usage |
|---|---|
| **Nom** | Cliquez sur le nom pour le modifier (60 caractères maximum) |
| **Audible / Muette** | Exclut temporairement la prise du mélange, sans la supprimer |
| **Supprimer** | Retire la prise, après confirmation |
| **Couper** | Les curseurs **Début** et **Fin** choisissent le passage conservé. La partie grisée de la forme d'onde est ignorée. |
| **Boucle** | **Répéter le passage** de 2 à 64 fois à la suite, pratique pour un motif rythmique |
| **Départ à** | Décale le début de la prise dans le morceau, en secondes |
| **Volume** | De 0 à 150 % |
| **Effets** | Ouvrez le volet **Effets** pour régler : un **filtre** passe-bas (son étouffé) ou passe-haut (son fin, type radio) avec sa fréquence ; l'**écho** (quantité et délai) ; la **réverbération** ; la **distorsion** |

**Écouter le mélange** joue toutes les prises audibles ensemble, avec leurs réglages. La barre de lecture permet de se déplacer, et **les réglages s'appliquent en direct** pendant l'écoute.

### Étape 4 : sauvegarder dans la bibliothèque

![Sauvegarde du morceau](images/07-sauvegarde.png)

1. **Titre** (facultatif). Par défaut, le morceau s'appelle « Enregistrement du *date et heure* ».
2. L'application affiche la durée et la taille estimée du MP3. La limite de 25 Mo correspond à environ **18 minutes** de musique. Si une prise a de l'écho ou de la réverbération, 2,5 secondes sont ajoutées à la fin pour laisser l'effet s'éteindre.
3. **Sauvegarder dans ma bibliothèque**. Trois étapes s'enchaînent, chacune avec sa barre de progression : le mélange des prises, la conversion en MP3, puis l'envoi au serveur.
4. Vous revenez à la bibliothèque, où le morceau apparaît au format MP3.

### Ne pas perdre son travail

![Confirmation avant de quitter l'enregistreur](images/08-quitter.png)

Les prises n'existent **que dans l'onglet ouvert** tant qu'elles ne sont pas sauvegardées.

- Si vous quittez la page, l'application demande confirmation : **Rester** ou **Quitter**.
- Si vous fermez ou rechargez l'onglet, le navigateur affiche sa propre alerte.
- Si vous vous déconnectez, ou si votre session de 2 heures expire, les prises non sauvegardées sont perdues. Pour une longue séance, sauvegardez régulièrement.

### Conseils pour un bon enregistrement

- **Guitare** : branchez-la sur une interface audio USB plutôt que de la jouer devant le micro de l'ordinateur, et décochez la réduction de bruit.
- **Superposition** : enregistrez d'abord la partie rythmique, puis jouez les autres prises par-dessus, au casque.
- **Décalage** : selon le matériel, une nouvelle prise peut être légèrement en retard sur les autres. Corrigez-le avec **Départ à** ou avec le curseur **Début** de la coupe.

---

## 8. Les paramètres

La page **Paramètres** (lien dans l'en-tête) regroupe la personnalisation de l'application et la gestion de votre compte. Elle remplace l'ancienne page Profil : l'adresse `/profile` y mène désormais.

![Page Paramètres : apparence et bibliothèque](images/12-parametres.png)

### Apparence

Les réglages s'appliquent **immédiatement**, sur toutes les pages. Ils sont enregistrés **dans ce navigateur** : sur un autre appareil, vous retrouverez l'apparence par défaut.

| Réglage | Choix |
|---|---|
| **Thème** | Clair, Sombre, ou Selon le système (l'application suit alors le réglage clair/sombre de votre ordinateur, même s'il change en cours de route) |
| **Couleur d'accent** | Vert sapin, Bleu, Violet ou Cuivre : couleur de l'en-tête, des boutons et des liens |
| **Taille du texte** | Normale, Grande ou Très grande : toute l'interface s'agrandit |
| **Animer le fond de la bibliothèque** | Active ou suspend les visualisations (même réglage que le bouton **Suspendre les visuels** de la bibliothèque) |

**Rétablir l'apparence par défaut** remet ces quatre réglages à zéro, sans toucher à ceux de la bibliothèque.

![La bibliothèque en thème sombre, accent violet](images/14-theme-sombre.png)

### Bibliothèque

- **Pistes affichées par page** : **Automatique** (par défaut : 4 sur un téléphone, 6 sur un écran moyen, 10 sur un grand écran), ou un nombre fixe : 5, 10 ou 20. Sous la liste, l'application indique combien de pistes le mode automatique affiche sur votre écran actuel.
- **Format proposé à l'export d'une piste** : format d'origine, MP3 ou WAV (voir [Exporter de la musique](#6-exporter-de-la-musique)).

### Compte

![Section Compte : nom, email et mot de passe](images/13-parametres-compte.png)

| Formulaire | Ce qu'il faut saisir |
|---|---|
| **Nom affiché** | Le nouveau nom (2 caractères minimum). Il apparaît aussitôt dans l'en-tête. |
| **Adresse email** | La nouvelle adresse **et votre mot de passe actuel**. Vous vous connecterez ensuite avec la nouvelle adresse. |
| **Mot de passe** | Le mot de passe actuel, puis deux fois le nouveau (8 caractères minimum). |

Demander le mot de passe actuel protège votre compte : quelqu'un qui utiliserait votre ordinateur resté connecté ne pourrait pas en prendre le contrôle.

### Mes données

**Exporter toute ma bibliothèque** télécharge l'archive ZIP décrite plus haut : toutes vos pistes et leur tableau récapitulatif.

### Zone de danger : supprimer son compte

![Zone de danger, en thème sombre](images/15-zone-de-danger-sombre.png)

La suppression efface **définitivement** votre profil, toutes vos pistes et leurs fichiers audio. Pensez à exporter votre bibliothèque avant.

1. Saisissez votre mot de passe actuel.
2. Cochez « Je comprends que cette action est irréversible ».
3. Cliquez sur **Supprimer définitivement mon compte**, puis confirmez dans la boîte de dialogue. Le bouton actif par défaut y est **Annuler**, par précaution.

Vous êtes ensuite déconnecté et renvoyé vers la page de connexion. La même adresse email peut ensuite servir à créer un nouveau compte.

---

## 9. Accessibilité

- L'application est **utilisable au clavier** : la touche Tab parcourt les contrôles, et Entrée ou Espace les active.
- Les messages de succès et d'erreur sont **annoncés aux lecteurs d'écran**, et les erreurs le sont en priorité.
- Les curseurs annoncent leur valeur (« 0:03.4 », « 35 % »…), et le niveau d'entrée est exposé comme une jauge.
- Si votre système demande de **réduire les animations**, les visualisations sont coupées automatiquement.
- Dans les **Paramètres**, la **taille du texte** agrandit toute l'interface, et le **thème sombre** réduit l'éblouissement. Ces deux réglages respectent les contrastes de lecture (WCAG AA).
- Dans les boîtes de confirmation d'une action destructive, le focus est placé sur **Annuler** : un appui involontaire sur Entrée ne supprime rien.
- La page en cours est signalée dans la navigation (soulignement marqué et `aria-current="page"`).
