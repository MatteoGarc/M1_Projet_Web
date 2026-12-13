#!/usr/bin/env bash
# Installe ou met à jour Guitar Practice Cloud sur une VM Ubuntu (22.04 ou 24.04),
# ARM (Oracle Ampere A1) ou x86 (AMD, Intel), par exemple chez Oracle Cloud.
#
#   sudo bash deploy/install.sh <nom-de-domaine>
#
# À lancer depuis le dépôt cloné sur la VM, avec le compte qui l'a cloné.
# Le script peut être relancé sans risque : c'est aussi lui qui déploie une
# nouvelle version après un `git pull` (le domaine est alors mémorisé).
#
# Ce qu'il fait : swap si la VM a peu de mémoire, Node.js 24, Caddy (HTTPS
# automatique), backend/.env avec un secret JWT aléatoire, dépendances, build
# Angular, pare-feu de la VM, service systemd pour l'API, configuration de Caddy.
# Guide complet : docs/DEPLOIEMENT.md, section « Héberger sur Oracle Cloud ».
set -Eeuo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_DIR="$REPO_DIR/deploy"
BACKEND_DIR="$REPO_DIR/backend"
FRONTEND_DIR="$REPO_DIR/frontend-starter"
BUILD_DIR="$FRONTEND_DIR/dist/gpc/browser"
ENV_FILE="$BACKEND_DIR/.env"
WEB_ROOT=/srv/gpc/browser
CONFIG_DIR=/etc/gpc
SERVICE=gpc-api

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
info() { printf '    %s\n' "$*"; }
warn() { printf '\033[1;33m[!] %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m[x] %s\033[0m\n' "$*" >&2; exit 1; }
trap 'die "Échec à la ligne $LINENO. Corrigez le problème, puis relancez le script."' ERR

if [[ ${1:-} == -h || ${1:-} == --help ]]; then
  sed -n '2,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
  exit 0
fi

# --- Vérifications -----------------------------------------------------------

[[ $EUID -eq 0 ]] || die "Lancez le script avec sudo : sudo bash deploy/install.sh <domaine>"
APP_USER="${SUDO_USER:-}"
[[ -n $APP_USER && $APP_USER != root ]] \
  || die "Lancez le script avec sudo depuis votre compte habituel, pas directement en root."
APP_GROUP="$(id -gn "$APP_USER")"
[[ "$(stat -c %U "$REPO_DIR")" == "$APP_USER" ]] \
  || die "Le dépôt $REPO_DIR n'appartient pas à $APP_USER : clonez-le sans sudo."
[[ -f $BACKEND_DIR/package.json && -f $FRONTEND_DIR/package.json ]] \
  || die "Dossiers backend/ et frontend-starter/ introuvables dans $REPO_DIR."
# shellcheck source=/dev/null
. /etc/os-release
[[ ${ID:-} == ubuntu ]] || warn "Script prévu pour Ubuntu ; système détecté : ${PRETTY_NAME:-inconnu}."
info "Système : ${PRETTY_NAME:-inconnu}, processeur $(uname -m)"

DOMAIN="${1:-}"
if [[ -z $DOMAIN && -f $CONFIG_DIR/domain ]]; then DOMAIN="$(<"$CONFIG_DIR/domain")"; fi
DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN%%/*}"
DOMAIN="${DOMAIN,,}"
[[ -n $DOMAIN ]] || die "Indiquez le nom de domaine, par exemple :
    sudo bash deploy/install.sh gpc-m1.duckdns.org"
[[ $DOMAIN =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || die "Nom de domaine invalide : $DOMAIN"
# Le certificat HTTPS n'est délivré que si le domaine pointe vers cette VM.
DOMAIN_IP="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR == 1 {print $1}' || true)"
if [[ -n $DOMAIN_IP ]]; then
  info "$DOMAIN pointe vers $DOMAIN_IP : ce doit être l'adresse IP publique de la VM."
else
  warn "$DOMAIN ne pointe vers aucune adresse : le certificat HTTPS ne pourra pas être obtenu.
    Avec DuckDNS, saisissez l'adresse IP publique de la VM sur https://www.duckdns.org"
fi
mkdir -p "$CONFIG_DIR"
echo "$DOMAIN" > "$CONFIG_DIR/domain"

as_user() { sudo -u "$APP_USER" -H "$@"; }

# --- 1. Swap -----------------------------------------------------------------

step "Mémoire d'échange (swap)"
mem_kb="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)"
if (( mem_kb >= 2000000 )); then
  info "$(( mem_kb / 1024 )) Mo de mémoire : pas besoin de swap."
elif [[ -n "$(swapon --show --noheadings)" ]]; then
  info "Swap déjà actif."
else
  # La compilation d'Angular dépasse 1 Go de mémoire : sans swap, une petite VM
  # (Oracle VM.Standard.E2.1.Micro, Google e2-micro…) arrête le build.
  if [[ ! -f /swapfile ]]; then
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null || true
  fi
  if swapon /swapfile 2>/dev/null; then
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
    info "Swap de 2 Go activé."
  else
    rm -f /swapfile
    warn "Swap impossible à activer : la compilation risque de manquer de mémoire."
  fi
fi

# --- 2. Paquets système ------------------------------------------------------

step "Paquets système"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q >/dev/null
apt-get install -y -q ca-certificates curl git gnupg rsync >/dev/null

# --- 2 bis. SSH ----------------------------------------------------------------

step "SSH : résistance aux robots"
# Dès sa création, toute VM publique est balayée par des robots sur le port 22.
# Avec les réglages par défaut, sshd refuse alors une partie des vraies
# connexions (« Connection reset », MaxStartups) : on libère vite les robots.
SSHD_DROPIN=/etc/ssh/sshd_config.d/10-gpc.conf
if [[ -d /etc/ssh/sshd_config.d ]] && command -v sshd >/dev/null 2>&1; then
  cat > "$SSHD_DROPIN" <<'EOF'
# Installé par deploy/install.sh. Robots qui balaient le port 22 : libérer vite
# les connexions non authentifiées, pour ne pas refuser les vraies (MaxStartups).
LoginGraceTime 20
MaxStartups 30:30:150
PerSourceMaxStartups 5
MaxAuthTries 3
EOF
  if sshd -t 2>/dev/null; then
    systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || true
    info "sshd : connexions non authentifiées limitées à 20 s, 5 par adresse."
  else
    rm -f "$SSHD_DROPIN"
    warn "Réglage SSH refusé par sshd -t : configuration SSH laissée telle quelle."
  fi
fi

# --- 3. Node.js ----------------------------------------------------------------

step "Node.js"
# Versions exigées par Angular 22 : ^22.22.3, ^24.15.0 ou >= 26.
node_ok() {
  command -v node >/dev/null 2>&1 && node -e '
    const [M, m, p] = process.versions.node.split(".").map(Number);
    const ok = (M === 22 && (m > 22 || (m === 22 && p >= 3))) || (M === 24 && m >= 15) || M >= 26;
    process.exit(ok ? 0 : 1);'
}
if ! node_ok; then
  info "Installation de Node.js 24 LTS (dépôt officiel NodeSource)…"
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash - >/dev/null
  apt-get install -y -q nodejs >/dev/null
fi
node_ok || die "Node.js $(node -v 2>/dev/null || echo absent) est trop ancien pour Angular 22."
NODE_BIN="$(command -v node)"
info "Node.js $(node -v), npm $(npm -v)"

# --- 4. Caddy ------------------------------------------------------------------

step "Caddy (serveur web, HTTPS automatique)"
if ! command -v caddy >/dev/null 2>&1; then
  # Dépôt officiel : https://caddyserver.com/docs/install#debian-ubuntu-raspbian
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
    -o /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q >/dev/null
  apt-get install -y -q caddy >/dev/null
fi
info "$(caddy version | cut -d' ' -f1)"

# --- 5. backend/.env -----------------------------------------------------------

step "Configuration du backend (backend/.env)"
new_secret() { node -e 'console.log(require("node:crypto").randomBytes(48).toString("hex"))'; }
if [[ ! -f $ENV_FILE ]]; then
  uri="${MONGODB_URI:-}"
  if [[ -z $uri ]]; then
    [[ -t 0 ]] || die "backend/.env absent : relancez le script dans un terminal pour saisir MONGODB_URI."
    info "Collez la chaîne de connexion MongoDB Atlas (mongodb+srv://…), puis Entrée."
    info "La saisie reste masquée."
    read -rs -p "    MONGODB_URI : " uri
    echo
  fi
  [[ $uri == mongodb://* || $uri == mongodb+srv://* ]] \
    || die "Chaîne invalide : elle doit commencer par mongodb+srv:// ou mongodb://"
  install -m 600 -o "$APP_USER" -g "$APP_GROUP" /dev/null "$ENV_FILE"
  printf 'MONGODB_URI=%s\nJWT_SECRET=%s\nPORT=3000\n' "$uri" "$(new_secret)" > "$ENV_FILE"
  info "backend/.env créé, avec un secret JWT aléatoire."
else
  grep -q '^MONGODB_URI=mongodb' "$ENV_FILE" || die "MONGODB_URI manque dans backend/.env"
  # Le secret d'exemple, ou un secret trop court, permettrait de forger des tokens.
  if ! grep -q '^JWT_SECRET=.\{32,\}' "$ENV_FILE" || grep -q '^JWT_SECRET=replace-with' "$ENV_FILE"; then
    sed -i '/^JWT_SECRET=/d' "$ENV_FILE"
    echo "JWT_SECRET=$(new_secret)" >> "$ENV_FILE"
    info "JWT_SECRET absent ou trop faible : un secret aléatoire l'a remplacé."
  fi
  info "backend/.env existant conservé."
fi
chown "$APP_USER:$APP_GROUP" "$ENV_FILE"
chmod 600 "$ENV_FILE"
API_PORT="$(sed -n 's/^PORT=\([0-9][0-9]*\).*/\1/p' "$ENV_FILE" | tail -n 1)"
API_PORT="${API_PORT:-3000}"

# --- 6. Dépendances et build ---------------------------------------------------

step "Dépendances du backend"
as_user bash -c 'cd "$1" && npm ci --omit=dev --no-audit --no-fund' _ "$BACKEND_DIR"
as_user mkdir -p "$BACKEND_DIR/data/uploads"

step "Compilation du frontend Angular (plusieurs minutes sur une petite VM)"
as_user env NG_CLI_ANALYTICS=false NODE_OPTIONS=--max-old-space-size=2048 \
  bash -c 'cd "$1" && npm ci --no-audit --no-fund && npm run build' _ "$FRONTEND_DIR"
[[ -f $BUILD_DIR/index.html ]] || die "Build introuvable : $BUILD_DIR/index.html"
mkdir -p "$WEB_ROOT"
rsync -a --delete "$BUILD_DIR/" "$WEB_ROOT/"
chmod -R a+rX "$(dirname "$WEB_ROOT")"
# Copie hors du dépôt : un prochain build en échec ne casse pas le site en ligne.
info "Frontend copié dans $WEB_ROOT, servi par l'API"

# --- 7. Pare-feu de la VM -------------------------------------------------------

# Avant Caddy : il doit joindre Let's Encrypt par les ports 80 et 443 dès son démarrage.
step "Pare-feu de la VM"
if command -v ufw >/dev/null 2>&1 && grep -q 'Status: active' <<<"$(ufw status 2>/dev/null)"; then
  ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null && ufw allow 443/udp >/dev/null
  info "ufw : ports 80 et 443 ouverts."
elif command -v iptables >/dev/null 2>&1 && grep -q -- '-j REJECT' <<<"$(iptables -S INPUT 2>/dev/null)"; then
  # Images Ubuntu d'Oracle Cloud : tout est rejeté sauf SSH.
  for port in 80 443; do
    iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null \
      || iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
  done
  # Sans sauvegarde, les règles disparaîtraient au redémarrage de la VM.
  if command -v netfilter-persistent >/dev/null 2>&1; then
    netfilter-persistent save >/dev/null 2>&1 || warn "Règles iptables non sauvegardées : relancez le script après un redémarrage."
  fi
  info "iptables : ports 80 et 443 ouverts."
else
  info "Pas de pare-feu local actif."
fi
info "Chez Oracle Cloud, les ports 80 et 443 doivent AUSSI être ouverts dans la liste
    de sécurité du réseau (VCN) : voir docs/DEPLOIEMENT.md."

# --- 8. Service de l'API -------------------------------------------------------

step "Service de l'API ($SERVICE)"
sed -e "s|__USER__|$APP_USER|g" -e "s|__BACKEND_DIR__|$BACKEND_DIR|g" -e "s|__NODE__|$NODE_BIN|g" \
  -e "s|__WEB_ROOT__|$WEB_ROOT|g" "$DEPLOY_DIR/$SERVICE.service" > "/etc/systemd/system/$SERVICE.service"
systemctl daemon-reload
systemctl enable --quiet "$SERVICE"
systemctl restart "$SERVICE"
api_ok=
for _ in $(seq 1 45); do
  if curl -fsS -o /dev/null "http://127.0.0.1:$API_PORT/api/health" 2>/dev/null; then api_ok=1; break; fi
  sleep 1
done
if [[ -z $api_ok ]]; then
  journalctl -u "$SERVICE" -n 25 --no-pager || true
  die "L'API ne répond pas (journal ci-dessus). Cause la plus fréquente : l'adresse IP
    de la VM n'est pas autorisée dans MongoDB Atlas (Security > Network Access)."
fi
info "API prête sur 127.0.0.1:$API_PORT"

# --- 9. Caddy -----------------------------------------------------------------

step "Site https://$DOMAIN"
sed -e "s|__DOMAIN__|$DOMAIN|g" -e "s|__API_PORT__|$API_PORT|g" \
  "$DEPLOY_DIR/Caddyfile" > /etc/caddy/Caddyfile
if ! out="$(caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile 2>&1)"; then
  echo "$out" >&2
  die "Configuration de Caddy invalide."
fi
systemctl enable --quiet caddy
systemctl reload-or-restart caddy

# --- 10. Vérification -----------------------------------------------------------

step "Vérification depuis Internet"
site_ok=
for _ in $(seq 1 12); do
  if curl -fsS --max-time 10 -o /dev/null "https://$DOMAIN/api/health" 2>/dev/null; then site_ok=1; break; fi
  sleep 5
done
if [[ -n $site_ok ]]; then
  info "https://$DOMAIN répond, certificat HTTPS valide."
else
  warn "https://$DOMAIN ne répond pas encore. Vérifiez que :
    - le nom de domaine pointe bien vers l'adresse IP publique de la VM ;
    - les ports 80 et 443 sont ouverts chez l'hébergeur (Oracle Cloud : liste de
      sécurité du VCN, règles d'entrée TCP 80 et 443 depuis 0.0.0.0/0) ;
    puis consultez le journal de Caddy : sudo journalctl -u caddy -n 50 --no-pager"
fi

trap - ERR
cat <<EOF

$(printf '\033[1;32m')Déploiement terminé.$(printf '\033[0m')
    Site          : https://$DOMAIN
    Compte démo   : demo@example.com / Demo1234!
    Mettre à jour : git pull && sudo bash deploy/install.sh
    Journal API   : sudo journalctl -u $SERVICE -f
EOF
