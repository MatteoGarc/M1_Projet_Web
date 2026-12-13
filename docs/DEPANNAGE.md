# Dépannage

Les problèmes les plus courants, classés par partie du projet. Chaque entrée part du **symptôme visible** (message d'erreur, comportement) pour arriver à la solution.

**Sommaire** : [Backend](#backend) · [Frontend](#frontend) · [Enregistreur](#enregistreur) · [Export](#export) · [Paramètres et compte](#paramètres-et-compte) · [Tests](#tests)

---

## Backend

| Symptôme | Cause probable | Solution |
|---|---|---|
| `node: .env: not found` au lancement de `npm start` | Le fichier `backend/.env` n'existe pas. | Copier le modèle : `cp .env.example .env` (PowerShell : `Copy-Item .env.example .env`), puis le remplir. |
| `MONGODB_URI manque dans backend/.env` | La variable est absente ou vide. | Renseigner `MONGODB_URI` (voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md#mongodb)). |
| `MongoServerSelectionError`, ou le démarrage se bloque environ 30 secondes puis échoue | MongoDB injoignable : service local arrêté, IP non autorisée sur Atlas, ou port 27017 bloqué par le réseau (fréquent sur les réseaux d'université). | En local, démarrer MongoDB. Sur Atlas, ajouter votre IP dans *Network Access*. Si le réseau bloque, utiliser MongoDB en local ou un autre réseau (partage de connexion du téléphone, par exemple). |
| `querySrv ENOTFOUND _mongodb._tcp…` | Nom du cluster Atlas mal recopié, ou DNS qui ne résout pas les enregistrements SRV. | Recopier la chaîne depuis Atlas (*Connect → Drivers*). En dernier recours, utiliser la chaîne « standard » `mongodb://…` proposée par Atlas pour les anciens pilotes. |
| `bad auth : authentication failed` | Utilisateur ou mot de passe de la **base de données** incorrect. Ce ne sont pas ceux du compte Atlas. | Vérifier l'utilisateur dans *Database Access*. Encoder les caractères spéciaux du mot de passe (`@` → `%40`, `:` → `%3A`…). |
| `EADDRINUSE: address already in use :::3000` | Un autre processus utilise déjà le port, souvent un backend lancé dans un autre terminal. | Arrêter l'autre processus (Windows : `netstat -ano \| findstr :3000` puis `taskkill /PID <pid> /F` ; macOS/Linux : `lsof -i :3000`). Ou changer `PORT` **et** `proxy.conf.json`. |
| `bad option: --env-file` | Version de Node.js trop ancienne. | Installer Node.js 22.12 ou plus récent (`node --version`). |
| Les fichiers uploadés n'apparaissent pas dans `backend/data/uploads/` | Le backend a été lancé depuis un autre dossier : les fichiers sont dans `data/uploads/` **de ce dossier-là**. | Toujours lancer le backend depuis `backend/`. |

---

## Frontend

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Serveur injoignable : vérifiez que le backend est démarré. » | Le backend n'est pas lancé, ou il a planté. | Lancer `npm start` dans `backend/` et lire son terminal. |
| Les appels à `/api/…` renvoient `404` alors que le backend tourne | Le frontend a été lancé avec `ng serve` sans le proxy. | Lancer le frontend avec `npm start`, qui ajoute `--proxy-config proxy.conf.json`. |
| Renvoi vers la page de connexion à chaque action | Le token a expiré (au bout de 2 heures), ou `JWT_SECRET` a changé depuis la connexion : les anciens tokens deviennent invalides. | Se reconnecter. C'est le comportement attendu. |
| « Identifiants incorrects » avec le compte de démonstration | Le backend n'a jamais démarré sur cette base : le compte est créé au démarrage. Ou l'email est mal saisi. | Démarrer le backend une fois, puis utiliser `demo@example.com` / `Demo1234!`. |
| « Format non accepté (type inconnu) » ou un type inattendu pour un fichier pourtant audio | Le type MIME est déduit de l'extension par le navigateur et le système. Certaines combinaisons renvoient un type absent de la liste acceptée, ou aucun type. | Vérifier l'extension (`.mp3`, `.wav`, `.ogg`, `.m4a`), ou convertir le fichier en MP3. |
| « … fait 31,2 Mo : la limite est de 25 Mo. » | Fichier trop lourd. | Le compresser, par exemple en MP3 à 192 kbit/s (environ 1,4 Mo par minute). |
| Le nom du fichier s'affiche avec des caractères étranges (`MÃ©lodie.mp3`) | Défaut connu du décodage des noms de fichiers accentués (voir [`LIMITES.md`](LIMITES.md)). | Renommer le fichier sans accents avant l'import. Le titre peut, lui, contenir des accents. |
| « ce format audio n'est pas pris en charge par votre navigateur » à la lecture | Le navigateur ne sait pas décoder ce format, par exemple de l'OGG sur une ancienne version de Safari. | Utiliser un autre navigateur, ou importer la piste en MP3. |
| La page est lente et les ventilateurs s'emballent sur la bibliothèque | Les visualisations WebGL sont rendues par le processeur (machine virtuelle, pas d'accélération graphique). | Cliquer sur **Suspendre les visuels**, choisir **Désactivé** dans **Visualisation**, ou décocher « Animer le fond de la bibliothèque » dans les **Paramètres**. Le choix de suspendre est mémorisé. |
| « Contexte graphique perdu. Resélectionnez un mode. », « Preset indisponible » ou « Shader indisponible » | La carte graphique a réinitialisé WebGL (mise en veille, pilote), ou le moteur de visualisation n'a pas pu se charger (connexion coupée). La musique, elle, continue. | Cliquer sur **Réessayer**, ou sur **Revenir au fond**. Si le problème revient, recharger la page. |
| Le panneau Butterchurn ou ISF reste immobile | Aucune piste n'est en cours de lecture : les visuels réagissent à la musique jouée. | Lancer une piste avec **▶ Lire**. |

---

## Enregistreur

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Votre navigateur ne permet pas d'enregistrer du son » | Page servie en HTTP sur une autre adresse que `localhost`, ou navigateur trop ancien. | Utiliser `https://…` ou `http://localhost`, avec un navigateur récent. |
| « Accès au micro refusé… » | L'autorisation a été refusée, dans le navigateur ou dans le système. | Cliquer sur l'icône à gauche de la barre d'adresse et autoriser le micro, puis **Réactiver le micro**. Sous Windows, vérifier aussi *Paramètres → Confidentialité et sécurité → Microphone*. |
| « Aucune entrée audio trouvée : branchez un micro ou une carte son. » | Aucun périphérique d'entrée détecté. | Brancher le périphérique : la liste se met à jour automatiquement. |
| « Cette entrée est déjà utilisée par une autre application. » | Une autre application (logiciel de MAO, visioconférence…) a pris le périphérique en mode exclusif. | Fermer l'autre application, ou désactiver le mode exclusif dans les propriétés du périphérique sous Windows. |
| Les entrées s'appellent « Entrée audio 1 », « Entrée audio 2 »… | Le navigateur cache les noms tant que le micro n'est pas autorisé. | Autoriser le micro : les vrais noms apparaissent. |
| « Saturation ! Baissez le volume d'entrée » | Le signal est trop fort et sera distordu. | Baisser le gain sur l'interface audio, ou le niveau du micro dans les réglages du système. |
| Le son de la guitare est étouffé ou « pompe » | La réduction de bruit et d'écho est active. | Décocher **Réduction de bruit et d'écho** : elle est pensée pour la voix. |
| Les autres prises s'entendent dans la nouvelle prise, ou un larsen apparaît | Écoute des autres prises sur les haut-parleurs pendant l'enregistrement. | Utiliser un casque, ou décocher **Écouter les autres prises pendant l'enregistrement**. |
| La nouvelle prise est légèrement en retard sur les autres | Latence de la carte son, non compensée automatiquement. | Avancer la prise avec le curseur **Début** de la coupe, ou décaler les autres prises avec **Départ à**. |
| « Le morceau est trop long : le MP3 dépasserait 25 Mo. » | Le morceau dépasse environ 18 minutes. | Couper les prises, ou réduire les répétitions des boucles. |
| Retour à la connexion pendant la sauvegarde, prises perdues | La session de 2 heures a expiré pendant la séance (voir [`LIMITES.md`](LIMITES.md)). | Se reconnecter. Lors des longues séances, sauvegarder régulièrement. |

---

## Export

| Symptôme | Cause probable | Solution |
|---|---|---|
| Rien ne se télécharge après « Exporter » | Le navigateur bloque les téléchargements automatiques du site, ou demande une autorisation (Safari : « Autoriser les téléchargements sur ce site ? »). | Accepter la demande, puis vérifier le dossier Téléchargements. |
| « Votre navigateur ne sait pas décoder ce fichier. Exportez-le dans son format d’origine. » | La conversion passe par le décodeur du navigateur, qui ne connaît pas ce format (par exemple OGG sur certaines versions de Safari). | Choisir « Format d’origine », ou convertir depuis un autre navigateur. |
| « Mémoire insuffisante pour convertir un fichier aussi long… » | Une piste très longue est décodée entièrement en mémoire avant d’être convertie. | Exporter dans le format d’origine. |
| La conversion d’une longue piste prend du temps | Le décodage et l’encodage se font dans le navigateur (voir [`LIMITES.md`](LIMITES.md#export)). | Patienter : la barre de progression avance. « Annuler » arrête tout. |
| « Aucune piste à exporter (HTTP 404) » | Bibliothèque vide, ou pistes sélectionnées supprimées entre-temps (par exemple dans un autre onglet). | Cliquer sur « Actualiser », puis refaire la sélection. |
| « Export trop volumineux (4 Go maximum)… (HTTP 413) » | L’archive dépasserait la taille maximale d’un ZIP sans ZIP64. | Exporter la bibliothèque en plusieurs sélections. |
| « n piste(s) n’ont pas pu être exportées : fichier introuvable sur le serveur » | Le fichier audio de ces pistes a disparu du disque du serveur (effacé à la main, sauvegarde incomplète…). | Ouvrir `bibliotheque.csv` dans l’archive : ces pistes y ont le statut « fichier introuvable sur le serveur ». Les restaurer depuis une sauvegarde, ou les supprimer de la bibliothèque. |
| Le téléchargement de l’archive échoue au milieu, derrière Nginx | Délai d’attente ou mise en tampon du proxy. | Voir la configuration `location /api/tracks/export` dans [`DEPLOIEMENT.md`](DEPLOIEMENT.md#3-configurer-le-serveur-frontal-exemple-nginx). |

---

## Paramètres et compte

| Symptôme | Cause probable | Solution |
|---|---|---|
| Le thème ou les autres préférences reviennent aux valeurs par défaut | Elles sont enregistrées dans le navigateur (`localStorage`) : navigation privée stricte, données du site effacées ou bloquées, ou autre navigateur. | Autoriser les données du site. Sur un autre appareil, régler à nouveau ses préférences (voir [`LIMITES.md`](LIMITES.md#fonctionnalités)). |
| Un bref affichage en thème clair au chargement, malgré le thème sombre | Un en-tête `Content-Security-Policy` du serveur bloque le petit script de `index.html` qui applique le thème avant le démarrage d’Angular. | Autoriser ce script dans la politique (voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md#content-security-policy)). Sans lui, le thème s’applique quand même, une fraction de seconde plus tard. |
| « Mot de passe actuel incorrect (HTTP 403) » ou « Mot de passe incorrect (HTTP 403) » | Le mot de passe de confirmation est faux. | Ressaisir le mot de passe actuel, celui utilisé pour se connecter. |
| « Email déjà utilisé (HTTP 409) » | Un autre compte utilise déjà cette adresse. | Choisir une autre adresse. |
| « Les deux nouveaux mots de passe ne correspondent pas. » | Faute de frappe dans la confirmation. | Ressaisir les deux champs. |
| Après un changement de mot de passe, un autre appareil reste connecté | Les tokens déjà émis restent valables jusqu’à leur expiration, 2 heures au plus (voir [`LIMITES.md`](LIMITES.md#sécurité)). | Se déconnecter sur l’autre appareil, ou attendre l’expiration. |
| « Compte supprimé, mais N fichier(s) audio n’ont pas pu être effacés du serveur » | Le compte est bien supprimé, mais des fichiers sont restés sur le disque du serveur. | Prévenir l’administrateur. Le journal du backend indique les fichiers concernés (`[user] Fichier audio non supprimé`). |

---

## Tests

| Symptôme | Cause probable | Solution |
|---|---|---|
| Le premier `npm test` du backend est très long | `mongodb-memory-server` télécharge un binaire MongoDB, d'environ 780 Mo sous Windows. | Patienter : les lancements suivants réutilisent le cache. Voir [`backend/TESTING.md`](../backend/TESTING.md). |
| Les tests E2E échouent avec le **code 3** | Le lanceur a détecté une différence entre l'état du PC avant et après les tests. Ce peut être un fichier modifié **pendant** l'exécution, par exemple si vous éditiez le dépôt en même temps. | Lire la liste des différences affichée, ne pas modifier le dépôt pendant l'exécution, puis relancer. |
| Les tests E2E téléchargent plusieurs centaines de Mo à chaque lancement | Comportement normal : rien n'est conservé entre deux exécutions. | Réutiliser ce qui est déjà installé (exemple sous Windows ci-dessous). |
| Les tests E2E se bloquent (dialogues qui ne se ferment pas, audio qui ne charge pas) dans une machine virtuelle | Le rendu logiciel du fond WebGL ralentit la page. | Les tests tournent déjà avec « animations réduites ». Limiter le lancement à `--browsers=chromium`. |
| Les tests de l'enregistreur sont « skipped » sur WebKit | WebKit n'a pas de faux micro. | Comportement attendu : vérifier l'enregistreur à la main sur Safari. |
| Sous **Windows**, deux tests échouent sur WebKit : « importer un WAV… puis lecture » (`readyState` reste à 0) et « boîte de suppression : focus… » (le focus ne revient pas sur le bouton) | Le WebKit de Playwright pour Windows ne décode pas l'audio, et ne donne pas le focus à un bouton cliqué. Ces deux échecs existent aussi sans les fonctionnalités d'export et de paramètres (vérifié le 1er décembre 2026). Pour la même raison, le test de conversion MP3 y est ignoré. | Limite de l'environnement, pas de l'application : se fier aux résultats Chromium et Firefox, ou lancer WebKit sous macOS ou Linux. |

Pour réutiliser un MongoDB déjà présent dans le cache de `mongodb-memory-server` et le navigateur Edge installé, sans rien télécharger d'autre que les bibliothèques de test (Git Bash, depuis la racine du dépôt) :

```bash
MONGOMS_SYSTEM_BINARY="$USERPROFILE\.cache\mongodb-binaries\mongod-x64-win32-8.2.6.exe" \
E2E_CHROMIUM_EXECUTABLE="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" \
node e2e/run-e2e.mjs --browsers=chromium
```

Adaptez la version du binaire MongoDB à celle présente dans `~/.cache/mongodb-binaries/`.
