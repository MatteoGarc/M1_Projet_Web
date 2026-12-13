# Image unique de Guitar Practice Cloud : l'API Express sert aussi le build
# Angular, donc frontend et API partagent la même origine (pas de CORS, pas de
# serveur web frontal). Utilisable sur une VM, Railway, Render, Koyeb, Fly.io…
#
#   docker build -t gpc .
#   docker run -p 3000:3000 -e MONGODB_URI=… -e JWT_SECRET=… -v gpc-uploads:/data/uploads gpc
#
# Guide : docs/DEPLOIEMENT.md, section « Avec Docker ».

# --- 1. Build du frontend Angular -------------------------------------------
FROM node:24-alpine AS frontend
WORKDIR /app/frontend-starter
# vendor/ d'abord : package.json y pointe (overrides de mathjs).
COPY frontend-starter/package.json frontend-starter/package-lock.json ./
COPY frontend-starter/vendor ./vendor
RUN npm ci --no-audit --no-fund
COPY frontend-starter/ ./
RUN npm run build

# --- 2. Dépendances de production du backend --------------------------------
FROM node:24-alpine AS backend-deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# --- 3. Image finale ----------------------------------------------------------
FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    FRONTEND_DIR=/app/frontend \
    UPLOADS_DIR=/data/uploads
WORKDIR /app/backend
COPY --from=backend-deps /app/backend/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/src ./src
COPY --from=frontend /app/frontend-starter/dist/gpc/browser /app/frontend
# Les fichiers audio vont dans /data/uploads : montez-y un volume persistant,
# sinon ils disparaissent à chaque redémarrage du conteneur.
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1
# Pas de `npm start` : il exige backend/.env, alors qu'ici la configuration
# vient des variables d'environnement de l'hébergeur.
CMD ["node", "src/server.js"]
