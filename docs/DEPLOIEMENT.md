# Configuration et déploiement

Ce document décrit la configuration du backend, la mise en place de MongoDB (en local ou sur Atlas) et un déploiement de production.
Pour un simple lancement en développement, le [démarrage rapide du README](../README.md#démarrage-rapide) suffit.

**Sommaire** : [Variables d'environnement](#variables-denvironnement) · [MongoDB](#mongodb) · [Lancer en développement](#lancer-en-développement) · [Déployer en production](#déployer-en-production) · [Checklist de mise en production](#checklist-de-mise-en-production)

---

## Variables d'environnement

Le backend lit sa configuration dans les variables d'environnement. `npm start` les charge depuis `backend/.env` (option `--env-file` de Node.js). Un modèle est fourni dans [`backend/.env.example`](../backend/.env.example).

| Variable | Obligatoire | Valeur par défaut | Rôle |
|---|---|---|---|
| `MONGODB_URI` | **oui** | — | Chaîne de connexion MongoDB. Sans elle, le serveur refuse de démarrer (`MONGODB_URI manque dans backend/.env`). |
| `JWT_SECRET` | **fortement recommandée** | `tp1-development-secret` | Secret de signature des tokens. ⚠️ La valeur par défaut est publique : ne jamais l'utiliser en dehors de son poste. |
| `PORT` | non | `3000` | Port HTTP de l'API. Si vous le changez, mettez aussi à jour `frontend-starter/proxy.conf.json`. |
| `NODE_ENV` | non | — | Mettre `production` en production : Express n'affiche alors plus la pile d'appels dans ses pages d'erreur. |

Pour générer un secret JWT solide :

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

**Dossier des fichiers audio** : les uploads sont écrits dans `data/uploads/`, **relativement au dossier courant** du processus. Lancez donc toujours le backend depuis `backend/`, pour que les fichiers arrivent dans `backend/data/uploads/` (déjà exclu de Git). Ce dossier n'est pas configurable par une variable d'environnement.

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

## Déployer en production

### Architecture recommandée

Le backend ne sert pas les fichiers du frontend. En production, un **serveur web frontal** (reverse proxy) remplit trois rôles :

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

## Checklist de mise en production

Plusieurs points nécessitent une **modification du code** avant une mise en ligne publique. Ils sont détaillés dans [`LIMITES.md`](LIMITES.md).

- [ ] `JWT_SECRET` long et aléatoire, propre au serveur
- [ ] `NODE_ENV=production`
- [ ] HTTPS actif, avec redirection de HTTP vers HTTPS
- [ ] **Compte de démonstration désactivé** (modification de `backend/src/startup.js`)
- [ ] Secret par défaut supprimé : le serveur doit refuser de démarrer sans `JWT_SECRET` (modification de `backend/src/app.js`)
- [ ] CORS restreint au domaine du frontend, ou désactivé si tout passe par le même domaine
- [ ] Limitation de débit sur les routes d'authentification
- [ ] Accès réseau à MongoDB restreint à l'IP du serveur
- [ ] Sauvegardes de MongoDB **et** de `data/uploads/` planifiées et testées
