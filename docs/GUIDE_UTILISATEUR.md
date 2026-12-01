# Guide utilisateur

Ce guide présente l'utilisation de Guitar Practice Cloud, de la création du compte jusqu'à l'enregistrement d'un morceau en plusieurs prises.

**Sommaire**

1. [Avant de commencer](#1-avant-de-commencer)
2. [Créer un compte et se connecter](#2-créer-un-compte-et-se-connecter)
3. [La bibliothèque de pistes](#3-la-bibliothèque-de-pistes)
4. [Importer un fichier audio](#4-importer-un-fichier-audio)
5. [Supprimer une piste](#5-supprimer-une-piste)
6. [Enregistrer un morceau](#6-enregistrer-un-morceau)
7. [Le profil](#7-le-profil)
8. [Accessibilité](#8-accessibilité)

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

- **Créer un compte** (lien en haut à droite) : saisissez un nom (2 caractères minimum), un email et un mot de passe de **8 caractères minimum**. Vous êtes ensuite connecté et redirigé vers votre profil.
- **Connexion** : saisissez votre email et votre mot de passe. Vous arrivez sur votre bibliothèque.
- **Déconnexion** : bouton en haut à droite.

Une session dure **2 heures**. Une fois ce délai écoulé, la prochaine action vous renvoie vers la page de connexion.

> Un compte de démonstration existe sur toute installation neuve : `demo@example.com` / `Demo1234!`.

---

## 3. La bibliothèque de pistes

![Bibliothèque de pistes, avec une piste en cours de lecture](images/02-bibliotheque.png)

La page **Backing tracks** rassemble vos pistes, **5 par page**, de la plus récente à la plus ancienne. Vous ne voyez que vos propres pistes.

Chaque carte affiche le titre, le nom du fichier d'origine, le format (MP3, WAV, OGG ou M4A), la taille et la date d'ajout.

| Action | Effet |
|---|---|
| **▶ Lire** | Télécharge la piste puis la joue dans le lecteur **En cours de lecture**, au-dessus de la liste. Le bouton affiche « Chargement » pendant le téléchargement, qui peut prendre quelques secondes pour un gros fichier. |
| **Précédent / Suivant** | Change de page. L'indicateur « Page 1 / 2 » donne votre position. |
| **Actualiser** | Recharge la liste depuis le serveur, par exemple après un ajout fait depuis un autre onglet. |
| **Animations du fond** | Active ou coupe le fond animé. Le bouton est désactivé si votre système demande de réduire les animations. |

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

## 6. Enregistrer un morceau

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

## 7. Le profil

![Page de profil](images/09-profil.png)

La page **Profil** affiche votre nom, votre email et votre date d'inscription. Saisissez un **nouveau nom** (2 caractères minimum), puis cliquez sur **Enregistrer** : l'en-tête se met à jour aussitôt.

Après un rechargement de la page, cliquez sur **Charger mon profil** pour réafficher vos informations.

L'email et le mot de passe ne sont pas modifiables, et un compte ne peut pas être supprimé depuis l'application.

---

## 8. Accessibilité

- L'application est **utilisable au clavier** : la touche Tab parcourt les contrôles, et Entrée ou Espace les active.
- Les messages de succès et d'erreur sont **annoncés aux lecteurs d'écran**, et les erreurs le sont en priorité.
- Les curseurs annoncent leur valeur (« 0:03.4 », « 35 % »…), et le niveau d'entrée est exposé comme une jauge.
- Si votre système demande de **réduire les animations**, le fond animé est coupé automatiquement.
