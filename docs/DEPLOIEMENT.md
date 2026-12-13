# Configuration et déploiement

Ce document décrit la configuration du backend, la mise en place de MongoDB (en local ou sur Atlas), un hébergement gratuit sur Oracle Cloud et un déploiement de production.
Pour un simple lancement en développement, le [démarrage rapide de PRESENTATION.md](../PRESENTATION.md#démarrage-rapide) suffit.

**Sommaire** : [Variables d'environnement](#variables-denvironnement) · [MongoDB](#mongodb) · [Lancer en développement](#lancer-en-développement) · [Héberger sur Oracle Cloud](#héberger-sur-oracle-cloud-gratuit) · [Déployer en production](#déployer-en-production) · [Avec Docker](#avec-docker) · [Checklist de mise en production](#checklist-de-mise-en-production)

---

## Variables d'environnement

Le backend lit sa configuration dans les variables d'environnement. `npm start` les charge depuis `backend/.env` (option `--env-file` de Node.js). Un modèle est fourni dans [`backend/.env.example`](../backend/.env.example).

| Variable | Obligatoire | Valeur par défaut | Rôle |
|---|---|---|---|
| `MONGODB_URI` | **oui** | — | Chaîne de connexion MongoDB. Sans elle, le serveur refuse de démarrer (`MONGODB_URI manque dans backend/.env`). |
| `JWT_SECRET` | **fortement recommandée** | `tp1-development-secret` | Secret de signature des tokens. ⚠️ La valeur par défaut est publique : ne jamais l'utiliser en dehors de son poste. |
| `PORT` | non | `3000` | Port HTTP de l'API. Si vous le changez, mettez aussi à jour `frontend-starter/proxy.conf.json`. |
| `NODE_ENV` | non | — | Mettre `production` en production : Express n'affiche alors plus la pile d'appels dans ses pages d'erreur. |
| `UPLOADS_DIR` | non | `data/uploads` (relatif au dossier courant) | Dossier des fichiers audio. Chez un hébergeur, pointez-le vers un **volume persistant**. |
| `FRONTEND_DIR` | non | — (désactivé) | Dossier du build Angular (`frontend-starter/dist/gpc/browser`). S'il est défini, l'API sert aussi le frontend : un seul processus, une seule adresse. Le serveur refuse de démarrer si ce dossier ne contient pas `index.html`. |

Pour générer un secret JWT solide :

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

**Dossier des fichiers audio** : sans `UPLOADS_DIR`, les uploads sont écrits dans `data/uploads/`, **relativement au dossier courant** du processus. Lancez donc toujours le backend depuis `backend/`, pour que les fichiers arrivent dans `backend/data/uploads/` (déjà exclu de Git).

`backend/.env` est ignoré par Git. Ne le committez jamais, et ne collez jamais son contenu dans une issue ou une PR.

---

## MongoDB

### Option A : MongoDB en local

Avec Docker :

```bash
docker run -d --name gpc-mongo -p 27017:27017 -v gpc-mongo-data:/data/db mongo:8
```

Ou avec [MongoDB Community Server](https://www.mongodb.com/try/download/community) installé comme service. Dans les deux cas :

```ini
MONGODB_URI=mongodb://127.0.0.1:27017/guitar-practice-cloud
```

### Option B : MongoDB Atlas (cloud, offre gratuite)

1. Créez un compte sur [MongoDB Atlas](https://www.mongodb.com/atlas), puis un **cluster gratuit (M0)**.
2. **Database Access** : créez un utilisateur de base de données avec un mot de passe, et le rôle *Read and write to any database*.
3. **Network Access** : autorisez votre adresse IP (*Add Current IP Address*). Pour un serveur de production, ajoutez l'IP du serveur. Évitez `0.0.0.0/0`, qui ouvre la base au monde entier.
4. **Connect → Drivers** : copiez la chaîne de connexion `mongodb+srv://…`.
5. Collez-la dans `backend/.env` en remplaçant l'utilisateur, le mot de passe et le nom du cluster, **et en ajoutant le nom de la base** après le `/` :

   ```ini
   MONGODB_URI=mongodb+srv://gpc_user:MOT_DE_PASSE@cluster0.abcde.mongodb.net/guitar-practice-cloud?retryWrites=true&w=majority
   ```

   Si le mot de passe contient des caractères spéciaux (`@`, `:`, `/`, `#`…), encodez-les pour l'URL (`@` → `%40`).

Les collections (`users`, `tracks`) et leurs index sont créés automatiquement au premier démarrage.

> **Réseau universitaire** : certains réseaux bloquent le port sortant 27017 utilisé par Atlas. Si la connexion échoue uniquement depuis l'université, utilisez MongoDB en local ou un autre réseau (voir [`DEPANNAGE.md`](DEPANNAGE.md)).

---

## Lancer en développement

Deux terminaux :

```bash
# Terminal 1 : API sur http://localhost:3000
cd backend
npm ci
cp .env.example .env            # PowerShell : Copy-Item .env.example .env
npm start

# Terminal 2 : application sur http://localhost:4200
cd frontend-starter
npm ci
npm start
```

`npm run start:local` (backend) démarre **sans** lire `.env`. Les variables doivent alors être définies dans le shell. Si `JWT_SECRET` est absent, le secret par défaut est utilisé.

---

## Héberger sur Oracle Cloud (gratuit)

Cette section met l'application en ligne **gratuitement et en permanence**, sur une VM de l'offre *Always Free* d'Oracle Cloud. Le script [`deploy/install.sh`](../deploy/install.sh) fait toute l'installation.

### Pourquoi une VM

| Besoin de l'application | Conséquence |
|---|---|
| Les fichiers audio sont écrits sur le disque (`backend/data/uploads/`) | Il faut un **disque persistant**. Les offres PaaS gratuites (Render, Koyeb…) effacent le disque au redémarrage ou à la mise en veille : les pistes deviendraient illisibles. |
| Le frontend appelle l'API par des URL relatives (`/api/…`) | Le site et l'API doivent être sur **la même adresse**. Ici, l'API sert elle-même le site (`FRONTEND_DIR`). |
| Le micro n'est disponible qu'en HTTPS | Il faut un **certificat valide**, obtenu automatiquement par Caddy. |

```
Navigateur ──HTTPS──▶ Caddy :443 ──▶ Node.js :3000 ──┬──▶ site Angular   /srv/gpc/browser/
                                                      ├──▶ API /api/*  ──▶ MongoDB Atlas
                                                      └──▶ fichiers audio  backend/data/uploads/
```

### À savoir avant de commencer

- **Carte bancaire** : Oracle en demande une à l'inscription pour vérifier l'identité. Une empreinte temporaire peut apparaître, mais rien n'est débité tant que le compte reste sur l'offre gratuite. Les cartes prépayées ou virtuelles sont refusées. Un seul compte est autorisé par personne.
- **Région** : elle est choisie à l'inscription et **ne peut plus être changée**. Prenez *France Central (Paris)* ou *France South (Marseille)*.
- **Deux types de VM gratuites** :

  | VM | Processeur | Ressources gratuites | Pour cette application |
  |---|---|---|---|
  | `VM.Standard.A1.Flex` | ARM (Ampere) | Jusqu'à 4 cœurs et 24 Go de RAM au total | **Recommandée**, avec 2 cœurs et 12 Go. Installation en 5 minutes environ. |
  | `VM.Standard.E2.1.Micro` | x86 (AMD) | 1/8 de cœur et 1 Go de RAM, deux VM maximum | Solution de repli. Le script ajoute de la mémoire d'échange (swap), et la compilation d'Angular est beaucoup plus lente. |

  Le script fonctionne sur les deux : Node.js, Caddy et toutes les dépendances existent en version ARM.
- **« Out of capacity »** : les VM ARM gratuites sont très demandées, et Oracle refuse parfois d'en créer une. Réessayez plus tard, ou choisissez un autre *availability domain* dans le formulaire. En attendant, une VM `E2.1.Micro` fonctionne.
- **Instances inactives** : Oracle peut récupérer une VM *Always Free* jugée inactive pendant 7 jours. C'est le cas si, au 95ᵉ centile, le processeur est sous 20 % **et** le réseau sous 20 % **et**, pour les VM ARM, la mémoire sous 20 %. Une démonstration peu visitée est concernée. D'après les retours d'utilisateurs, Oracle envoie un e-mail puis **arrête** la VM, sans la supprimer : redémarrez-la depuis la console, et le site revient seul, car l'API et Caddy démarrent avec la VM. Pour éviter ces arrêts, le compte peut passer en *Pay As You Go* : les ressources *Always Free* restent gratuites, mais tout dépassement serait alors facturé.

### 1. Préparer MongoDB Atlas

Créez un cluster gratuit en suivant l'[option B](#option-b--mongodb-atlas-cloud-offre-gratuite), si ce n'est pas déjà fait. Pour séparer les données de la démonstration de celles du développement, changez le nom de la base dans la chaîne de connexion, par exemple `…mongodb.net/guitar-practice-cloud-demo?retryWrites=true&w=majority`.

### 2. Créer la VM

1. Créez un compte sur [oracle.com/cloud/free](https://www.oracle.com/cloud/free/).
2. Sur votre poste, créez une clé SSH si vous n'en avez pas : `ssh-keygen -t ed25519` (Entrée à chaque question).
3. Dans la console Oracle Cloud : **menu ☰ → Compute → Instances → Create instance**. Les libellés peuvent varier légèrement selon la version de la console.

   | Champ | Valeur |
   |---|---|
   | *Name* | `gpc` |
   | *Image* | **Change image → Ubuntu → Canonical Ubuntu 24.04**. L'image proposée par défaut est **Oracle Linux** : le script ne la prend pas en charge, il faut la changer. La version ARM (aarch64) d'Ubuntu est choisie automatiquement avec une forme Ampere. |
   | *Shape* | **Change shape → Virtual machine → Ampere → `VM.Standard.A1.Flex`**, 2 OCPU et 12 Go de mémoire. Vérifiez la mention *Always Free-eligible*. |
   | *Networking* | **Create new virtual cloud network** et **Create new public subnet** (surtout pas *private*). Cochez **Automatically assign public IPv4 address** si la console le permet. Si elle répond *Select a public subnet to assign a public IPv4 address*, laissez la case décochée : l'adresse s'ajoute après la création (étape 5). |
   | *Add SSH keys* | **Paste public keys** : collez le contenu de `~/.ssh/id_ed25519.pub` (le fichier **`.pub`**, jamais la clé privée) |
   | *Boot volume* | Valeur par défaut. L'offre gratuite couvre 200 Go de disque au total. |

4. **Create**, puis attendez l'état *Running*.
5. Si la page de la VM n'affiche pas de **Public IP address**, ajoutez-en une : onglet **Networking** (ou **Attached VNICs**) → VNIC principale → **IP administration** (ou **IPv4 Addresses**) → menu **⋮** de l'adresse privée → **Edit** → *Public IP type* : **Ephemeral public IP** → **Update**.

   Autre solution : créez d'abord le réseau avec **☰ → Networking → Virtual cloud networks → Start VCN Wizard → Create VCN with Internet Connectivity**, puis, dans le formulaire de la VM, choisissez ce réseau existant et son sous-réseau **public subnet-…** : la case d'adresse publique est alors disponible.
6. Notez l'**adresse IP publique** de la VM. Elle sert pour SSH, DuckDNS et MongoDB Atlas.

### 3. Ouvrir les ports 80 et 443 chez Oracle

Oracle filtre le trafic à **deux niveaux**. Le pare-feu interne de la VM (iptables) est ouvert par le script. La **liste de sécurité du réseau** doit être ouverte à la main :

1. Page de la VM → section ou onglet **Networking** (*Primary VNIC*) → lien du **Subnet**.
2. Onglet **Security** (ou **Security Lists**) → **Default Security List for …** → **Add Ingress Rules**. Ajoutez deux règles :

   | Source CIDR | IP Protocol | Destination Port Range |
   |---|---|---|
   | `0.0.0.0/0` | TCP | `80` |
   | `0.0.0.0/0` | TCP | `443` |

Le port 80 sert à Let's Encrypt pour délivrer le certificat, puis à rediriger HTTP vers HTTPS.

### 4. Nom de domaine gratuit et accès à Atlas

Le certificat HTTPS exige un nom de domaine. Oracle n'en fournit pas : [DuckDNS](https://www.duckdns.org) en donne un gratuitement.

1. Sur duckdns.org, connectez-vous (GitHub, Google…), choisissez un sous-domaine, par exemple `gpc-m1`, saisissez l'**adresse IP publique de la VM** dans *current ip*, puis **update ip**. Votre domaine est `gpc-m1.duckdns.org`.
2. Dans Atlas, **Security → Network Access → Add IP Address** : ajoutez l'adresse IP publique de la VM.

> Pourquoi pas `sslip.io` ou `nip.io` ? Ces domaines ne sont pas dans la [Public Suffix List](https://publicsuffix.org/), qui sert à Let's Encrypt pour décompter ses quotas : tous leurs utilisateurs partagent la même limite de certificats, souvent atteinte. `duckdns.org` y figure : chaque sous-domaine a son propre quota.

### 5. Installer

Connectez-vous à la VM depuis votre poste. Sur les images Ubuntu d'Oracle, l'utilisateur s'appelle `ubuntu` :

```bash
ssh ubuntu@<adresse-IP-de-la-VM>
```

Puis, sur la VM :

```bash
git clone https://github.com/MatteoGarc/M1_Projet_Web.git
cd M1_Projet_Web
git checkout main                  # la branche à mettre en ligne
sudo bash deploy/install.sh gpc-m1.duckdns.org
```

Au premier lancement, le script demande la chaîne de connexion MongoDB (saisie masquée), puis affiche l'adresse du site. Comptez environ 5 minutes sur une VM ARM, et nettement plus sur une `E2.1.Micro`.

Ce que fait le script :

- il vérifie que le domaine pointe vers une adresse, et affiche laquelle ;
- il ajoute 2 Go de swap si la VM a moins de 2 Go de mémoire, sinon la compilation d'Angular échoue ;
- il règle SSH pour que les robots qui balaient le port 22 ne fassent plus refuser vos connexions ;
- il installe Node.js 24 et [Caddy](https://caddyserver.com/), un serveur web qui obtient et renouvelle seul le certificat HTTPS ;
- il crée `backend/.env` (droits `600`) avec un `JWT_SECRET` aléatoire, et remplace le secret d'exemple s'il le trouve dans un `.env` existant ;
- il installe les dépendances (`npm ci --omit=dev` pour le backend), compile le frontend et copie le build dans `/srv/gpc/browser/`. Ainsi, une compilation ratée lors d'une mise à jour ne casse pas le site en ligne ;
- il ouvre les ports 80 et 443 du pare-feu de la VM et sauvegarde la règle, pour qu'elle survive à un redémarrage. Les images Ubuntu d'Oracle rejettent tout sauf SSH ;
- il lance l'API comme service systemd `gpc-api`, avec `NODE_ENV=production`, `FRONTEND_DIR=/srv/gpc/browser` et un redémarrage automatique. Le service ne peut écrire que dans `backend/data/` ;
- il configure Caddy à partir de [`deploy/Caddyfile`](../deploy/Caddyfile) : HTTPS, redirection de HTTP vers HTTPS, compression, uploads de 25 Mo et export ZIP transmis sans mise en tampon.

### 6. Vérifier

Ouvrez `https://<votre-domaine>`, connectez-vous et enregistrez une courte prise : le navigateur doit demander l'accès au micro.

### Mettre à jour le site

```bash
cd ~/M1_Projet_Web
git pull
sudo bash deploy/install.sh        # le domaine est mémorisé
```

### Commandes utiles

| Besoin | Commande |
|---|---|
| Suivre le journal de l'API | `sudo journalctl -u gpc-api -f` |
| Redémarrer l'API | `sudo systemctl restart gpc-api` |
| Journal de Caddy (HTTPS, certificat) | `sudo journalctl -u caddy -n 50 --no-pager` |
| Sauvegarder les fichiers audio | `tar czf ~/uploads-$(date +%F).tgz -C ~/M1_Projet_Web/backend data/uploads` |

### En cas de problème

| Symptôme | Cause probable | Solution |
|---|---|---|
| *Out of capacity* à la création de la VM | Plus de VM ARM gratuite disponible dans la région | Réessayer plus tard ou dans un autre *availability domain*, ou utiliser une `E2.1.Micro` |
| `ssh` ne répond pas | Mauvaise adresse IP, ou clé SSH différente de celle collée | Vérifier l'IP sur la page de la VM. `ssh -i ~/.ssh/id_ed25519 ubuntu@<IP>` |
| `Permission denied (publickey,gssapi-keyex,gssapi-with-mic)` avec l'utilisateur `ubuntu`, alors que `opc@<IP>` fonctionne | La VM tourne sous **Oracle Linux**, l'image par défaut | Il faut une nouvelle VM : *Replace boot volume* refuse de changer de système. Créez d'abord la VM Ubuntu, dans le même réseau et le même sous-réseau public (le quota ARM gratuit permet deux VM de 2 cœurs et 12 Go) : ainsi, pas de risque de *Out of capacity*. Mettez à jour l'IP dans DuckDNS et Atlas, puis supprimez l'ancienne VM (**Terminate**, avec *Permanently delete the attached boot volume*). |
| `kex_exchange_identification: Connection reset` ou `Connection closed by … port 22`, une fois sur deux | Des robots d'Internet saturent le SSH de la VM : au-delà de 10 connexions non authentifiées, `sshd` refuse des connexions au hasard (`journalctl -u ssh` : *MaxStartups throttling*) | Réessayer quelques fois : le script règle ensuite `sshd` pour libérer vite les robots. Pour les écarter complètement, limitez la règle SSH (port 22) de la liste de sécurité à votre adresse IP (`x.x.x.x/32`) au lieu de `0.0.0.0/0` |
| « L'API ne répond pas » à la fin du script | L'IP de la VM n'est pas autorisée dans Atlas, ou la chaîne de connexion est fausse | Ajouter l'IP dans **Network Access**, ou corriger `MONGODB_URI` dans `backend/.env`, puis relancer le script |
| « https://… ne répond pas encore » | Ports 80 et 443 fermés dans la liste de sécurité, ou domaine DuckDNS qui ne pointe pas vers la VM | Revoir l'[étape 3](#3-ouvrir-les-ports-80-et-443-chez-oracle) et l'IP saisie sur DuckDNS, puis `sudo systemctl restart caddy` |
| `Killed` ou `heap out of memory` pendant la compilation | Mémoire insuffisante (`E2.1.Micro`) | Vérifier que le swap est actif (`swapon --show`), puis relancer le script |
| Le site ne répond plus après quelques jours | VM arrêtée par Oracle pour inactivité | La redémarrer depuis la console : le site revient seul |
| Le site n'affiche pas les dernières modifications | Script non relancé après le `git pull` | `sudo bash deploy/install.sh` |

### Sécurité de cette installation

Plusieurs points de la [checklist](#checklist-de-mise-en-production) restent ouverts. C'est acceptable pour une démonstration, pas pour un service ouvert au public :

- **Le compte de démonstration reste actif**, avec des identifiants publiés dans le dépôt. La page de connexion propose son email, mais le mot de passe doit être tapé. Pour le protéger sans toucher au code, connectez-vous avec, changez son mot de passe dans **Paramètres**, puis transmettez le nouveau au correcteur. Le backend ne recrée ce compte que s'il n'existe plus.
- Les routes de connexion n'ont **pas de limitation de débit**.
- Le CORS reste ouvert à toutes les origines. Comme les tokens sont envoyés dans l'en-tête `Authorization` et non dans des cookies, un autre site ne peut pas agir au nom d'un utilisateur connecté.

---

## Déployer en production

### Architecture recommandée

Deux architectures sont possibles :

- **Un seul processus** : avec `FRONTEND_DIR`, l'API Express sert aussi le build Angular. C'est le plus simple chez un hébergeur (PaaS, conteneur, tunnel), qui fournit déjà le HTTPS. L'image [Docker](#avec-docker) fonctionne ainsi.
- **Un serveur web frontal** (Nginx, Caddy), décrit ci-dessous, adapté à une VM que vous administrez.

Dans les deux cas, le **HTTPS est indispensable** : sans lui, le navigateur refuse l'accès au micro et l'enregistreur ne fonctionne pas.

Le script [`deploy/install.sh`](../deploy/install.sh) met en place la première architecture sur une VM Ubuntu, avec Caddy pour le HTTPS (voir [Héberger sur Oracle Cloud](#héberger-sur-oracle-cloud-gratuit)). Les étapes ci-dessous décrivent la seconde, à la main, avec Nginx.

Avec un serveur web frontal (reverse proxy), celui-ci remplit trois rôles :

1. il sert les fichiers statiques du build Angular ;
2. il relaie `/api/*` vers le processus Node.js, ce qui reproduit le rôle du proxy de développement ;
3. il termine le **HTTPS**, **indispensable** : sans lui, le navigateur refuse l'accès au micro et l'enregistreur ne fonctionne pas.

```
Navigateur ──HTTPS──▶ Nginx / Caddy ──┬──▶ fichiers statiques  dist/gpc/browser/
                                      └──▶ /api/*  ──▶  Node.js :3000  ──▶ MongoDB
                                                                       └──▶ backend/data/uploads/
```

Comme le frontend et l'API partagent alors le même domaine, le navigateur n'a pas de règle CORS à appliquer.

### 1. Construire le frontend

```bash
cd frontend-starter
npm ci
npm run build          # résultat : dist/gpc/browser/
```

### 2. Lancer le backend comme un service

```bash
cd backend
npm ci --omit=dev      # sans mongodb-memory-server, inutile en production
NODE_ENV=production npm start
```

Pour un redémarrage automatique, utilisez un gestionnaire de processus, par exemple [PM2](https://pm2.keymetrics.io/) (`pm2 start npm --name gpc-api -- start`, lancé depuis `backend/`) ou un service systemd dont le `WorkingDirectory` est `backend/`.

### 3. Configurer le serveur frontal (exemple Nginx)

```nginx
server {
    listen 443 ssl;
    server_name gpc.example.com;
    # Certificats, par exemple obtenus avec certbot (Let's Encrypt)
    ssl_certificate     /etc/letsencrypt/live/gpc.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/gpc.example.com/privkey.pem;

    root /srv/gpc/browser;          # contenu de dist/gpc/browser/

    # Uploads jusqu'à 25 Mo (la valeur par défaut de Nginx, 1 Mo, bloquerait les uploads)
    client_max_body_size 26m;

    # Export ZIP de la bibliothèque : envoyé en flux, parfois volumineux.
    # Sans mise en tampon, l'archive part vers le navigateur au fil de l'eau.
    location /api/tracks/export {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_buffering off;
        proxy_read_timeout 300s;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Application monopage : toute URL inconnue (/tracks, /record…) renvoie index.html
    location / {
        try_files $uri $uri/ /index.html;
    }
}

server {
    listen 80;
    server_name gpc.example.com;
    return 301 https://$host$request_uri;
}
```

Les deux points faciles à oublier sont **`client_max_body_size`**, sans lequel les uploads de plus de 1 Mo échouent avec un `413`, et le **`try_files … /index.html`**, sans lequel un rechargement de `/tracks` donne un `404`.

Le bloc `location /api/tracks/export` est facultatif, mais recommandé : par défaut, Nginx met en tampon la réponse du backend, jusqu'à 1 Go sur le disque, avant de la transmettre. Pour une grosse archive, le téléchargement ne démarrerait qu'avec du retard.

### Content-Security-Policy

Si vous ajoutez un en-tête `Content-Security-Policy`, sachez que `src/index.html` contient un **petit script en ligne**. Il applique le thème enregistré avant le démarrage d'Angular, pour éviter un « flash » de thème clair. Autorisez-le par son empreinte (`script-src 'self' 'sha256-…'`, l'empreinte exacte étant indiquée par la console du navigateur lors du premier blocage), plutôt que par `'unsafe-inline'`. S'il est bloqué, l'application fonctionne quand même : le thème s'applique simplement une fraction de seconde plus tard.

### 4. Sauvegardes

Les données sont réparties en **deux endroits** qu'il faut sauvegarder **ensemble**. Une base sans les fichiers, ou l'inverse, donne des pistes illisibles ou des fichiers orphelins.

| Donnée | Sauvegarde |
|---|---|
| MongoDB | `mongodump --uri "$MONGODB_URI"`, ou les sauvegardes automatiques d'Atlas (offres payantes) |
| Fichiers audio | Copie du dossier `backend/data/uploads/` (`rsync`, snapshot du disque…) |

N'utilisez pas d'hébergement à disque éphémère (conteneur sans volume, certaines offres PaaS gratuites) sans volume persistant : les fichiers audio disparaîtraient à chaque redémarrage.

---

## Avec Docker

Le [`Dockerfile`](../Dockerfile) à la racine construit une image unique : il compile le frontend, installe les dépendances de production du backend, et lance l'API avec `FRONTEND_DIR` défini. Le site et l'API répondent donc sur le même port.

```bash
docker build -t gpc .
docker run -d --name gpc -p 3000:3000 \
  -e MONGODB_URI="mongodb+srv://…" \
  -e JWT_SECRET="$(node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))")" \
  -v gpc-uploads:/data/uploads \
  gpc
```

| Réglage de l'image | Valeur |
|---|---|
| Port | `PORT`, `3000` par défaut. Les hébergeurs qui imposent leur port (Render, Koyeb…) le fournissent par cette variable. |
| Fichiers audio | `/data/uploads` : **montez-y un volume**, sinon ils disparaissent quand le conteneur est recréé. |
| Utilisateur | `node` (UID 1000), pas `root`. Si l'hébergeur monte le volume en `root` (Railway, par exemple), le volume n'est pas inscriptible : sur Railway, ajoutez la variable `RAILWAY_RUN_UID=0`. |
| Santé | `GET /api/health`, vérifiée par le `HEALTHCHECK` de l'image. |

L'image ne contient ni `.env` ni secret : toute la configuration passe par les variables d'environnement de l'hébergeur. Elle ne termine pas le HTTPS : placez-la derrière un hébergeur qui le fournit, ou derrière Caddy ou Nginx.

---

## Checklist de mise en production

Plusieurs points nécessitent une **modification du code** avant une mise en ligne publique. Ils sont détaillés dans [`LIMITES.md`](LIMITES.md).

[`deploy/install.sh`](../deploy/install.sh) règle les trois premiers points : secret aléatoire, `NODE_ENV=production`, HTTPS avec redirection. L'accès réseau à MongoDB est traité à l'[étape 4](#4-nom-de-domaine-gratuit-et-accès-à-atlas) de l'hébergement sur Oracle Cloud.

- [ ] `JWT_SECRET` long et aléatoire, propre au serveur
- [ ] `NODE_ENV=production` (déjà défini dans l'image Docker)
- [ ] HTTPS actif, avec redirection de HTTP vers HTTPS
- [ ] **Compte de démonstration désactivé** (modification de `backend/src/startup.js`)
- [ ] Secret par défaut supprimé : le serveur doit refuser de démarrer sans `JWT_SECRET` (modification de `backend/src/app.js`)
- [ ] CORS restreint au domaine du frontend, ou désactivé si tout passe par le même domaine
- [ ] Limitation de débit sur les routes d'authentification
- [ ] Accès réseau à MongoDB restreint à l'IP du serveur
- [ ] Sauvegardes de MongoDB **et** de `data/uploads/` planifiées et testées
