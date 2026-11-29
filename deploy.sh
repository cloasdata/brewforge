#!/usr/bin/env bash
# =============================================================================
# BrewForge — One-Command Deployment, Update & Backup Script (Linux / macOS)
#
# Usage:
#   ./deploy.sh vps       # Production Linux VPS (Docker + PostgreSQL 16 + Caddy HTTPS)
#   ./deploy.sh local     # Local / LAN Home Server (Single Container + SQLite)
#   ./deploy.sh update    # Pull latest from GitHub & rebuild active Docker stack
#   ./deploy.sh backup    # Backup PostgreSQL or SQLite database to ./backups/
#   ./deploy.sh logs      # Tail logs of the active Docker stack
#   ./deploy.sh status    # Show container status & health check
# =============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

MODE="${1:-help}"
ENV_FILE="$ROOT_DIR/.env"
BACKUP_DIR="$ROOT_DIR/backups"
DOCKER_CMD=(docker)

info()  { printf "\033[1;34m[brewforge]\033[0m %s\n" "$*"; }
ok()    { printf "\033[1;32m[ok]\033[0m %s\n" "$*"; }
warn()  { printf "\033[1;33m[warn]\033[0m %s\n" "$*"; }
error() { printf "\033[1;31m[error]\033[0m %s\n" "$*" >&2; exit 1; }

random_hex() {
  local bytes="${1:-32}"
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$bytes"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c "import secrets; print(secrets.token_hex($bytes))"
  else
    head -c "$bytes" /dev/urandom | od -An -tx1 | tr -d ' \n'
  fi
}

detect_lan_ip() {
  if command -v hostname >/dev/null 2>&1; then
    local ip
    ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
    if [ -n "$ip" ]; then
      echo "$ip"
      return
    fi
  fi
  echo "localhost"
}

has_non_ascii() {
  LC_ALL=C test -n "$(printf '%s' "$1" | LC_ALL=C tr -d ' -~')"
}

strip_domain_url() {
  local cleaned
  cleaned="$(printf '%s' "$1" | tr -d '[:space:]')"
  cleaned="${cleaned#http://}"
  cleaned="${cleaned#https://}"
  cleaned="${cleaned%%/*}"
  printf '%s\n' "$cleaned"
}

to_punycode() {
  local cleaned
  cleaned="$(strip_domain_url "$1")"

  if [ -z "$cleaned" ]; then
    return 1
  fi

  if ! has_non_ascii "$cleaned"; then
    printf '%s\n' "$cleaned" | tr '[:upper:]' '[:lower:]'
    return 0
  fi

  local converted=""
  if [ -z "$converted" ] && command -v idn2 >/dev/null 2>&1; then
    converted="$(idn2 "$cleaned" 2>/dev/null || true)"
  fi
  if [ -z "$converted" ] && command -v node >/dev/null 2>&1; then
    converted="$(node -e 'console.log(new URL("https://" + process.argv[1]).hostname)' "$cleaned" 2>/dev/null || true)"
  fi
  if [ -z "$converted" ] && command -v python3 >/dev/null 2>&1; then
    converted="$(python3 -c '
import sys
d = sys.argv[1]
try:
    import idna
    print(idna.encode(d, uts46=True).decode("ascii"))
except Exception:
    print(d.encode("idna").decode("ascii"))
' "$cleaned" 2>/dev/null || true)"
  fi

  if [ -n "$converted" ] && ! has_non_ascii "$converted"; then
    printf '%s\n' "$converted" | tr '[:upper:]' '[:lower:]'
    return 0
  fi

  return 1
}

update_env_var() {
  local key="$1"
  local value="$2"
  local tmp_file="${ENV_FILE}.tmp.$$"
  awk -v k="$key" -v v="$value" '
    BEGIN { updated = 0 }
    index($0, k "=") == 1 { print k "=" v; updated = 1; next }
    { print }
    END { if (!updated) print k "=" v }
  ' "$ENV_FILE" > "$tmp_file"
  chmod 600 "$tmp_file"
  mv "$tmp_file" "$ENV_FILE"
}

run_git() {
  if [ "${EUID:-$(id -u)}" -eq 0 ] && [ -n "${SUDO_USER:-}" ] && command -v sudo >/dev/null 2>&1; then
    local git_owner
    git_owner="$(stat -c '%U' "$ROOT_DIR/.git" 2>/dev/null || stat -f '%Su' "$ROOT_DIR/.git" 2>/dev/null || true)"
    if [ "$git_owner" = "$SUDO_USER" ]; then
      sudo -u "$SUDO_USER" git "$@"
      return
    fi
  fi
  git "$@"
}

pull_latest_repo() {
  local strict="${1:-false}"
  if [ "${BREWFORGE_SKIP_PULL:-0}" = "1" ]; then
    return 0
  fi

  if ! command -v git >/dev/null 2>&1 || [ ! -d "$ROOT_DIR/.git" ]; then
    [ "$strict" = "true" ] && error "Not a Git repository; cannot pull updates."
    return 0
  fi

  if ! run_git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
    [ "$strict" = "true" ] && error "No upstream Git branch configured."
    return 0
  fi

  local before_hash after_hash
  before_hash="$(run_git hash-object "$ROOT_DIR/deploy.sh" 2>/dev/null || true)"
  info "Pulling latest changes from Git..."
  if ! run_git pull --ff-only; then
    if [ "$strict" = "true" ]; then
      error "git pull --ff-only failed. Resolve local Git changes and try again."
    else
      warn "Could not fast-forward from Git (continuing with local files)."
      return 0
    fi
  fi

  after_hash="$(run_git hash-object "$ROOT_DIR/deploy.sh" 2>/dev/null || true)"
  if [ -n "$before_hash" ] && [ "$before_hash" != "$after_hash" ]; then
    info "deploy.sh was updated; re-running with the latest version..."
    BREWFORGE_SKIP_PULL=1 exec bash "$ROOT_DIR/deploy.sh" "$MODE"
  fi
}

ensure_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    warn "Docker is not installed."
    if [ "$(uname -s)" = "Linux" ]; then
      read -r -p "Install Docker Engine automatically now? [Y/n] " ans
      ans="${ans:-Y}"
      if [[ "$ans" =~ ^[Yy]$ ]]; then
        info "Installing Docker Engine..."
        curl -fsSL https://get.docker.com | sudo sh
        sudo usermod -aG docker "${USER:-root}" || true
        ok "Docker installed."
      else
        error "Docker is required. Install Docker and re-run ./deploy.sh."
      fi
    else
      error "Docker is required. Please install Docker Desktop first."
    fi
  fi

  if docker info >/dev/null 2>&1; then
    DOCKER_CMD=(docker)
  elif command -v sudo >/dev/null 2>&1 && sudo docker info >/dev/null 2>&1; then
    DOCKER_CMD=(sudo docker)
    warn "Docker socket requires elevated permissions in this session; using 'sudo docker'."
    warn "Tip: Run 'sudo usermod -aG docker \$USER && newgrp docker' to use Docker without sudo."
  else
    error "Cannot connect to the Docker daemon. Ensure Docker is running and your user has permission (sudo usermod -aG docker \$USER && newgrp docker)."
  fi

  if ! "${DOCKER_CMD[@]}" compose version >/dev/null 2>&1; then
    error "Docker Compose v2 plugin ('docker compose') is required."
  fi
}

active_compose_file() {
  if [ -f "$ENV_FILE" ] && grep -qE '^BREWFORGE_DOMAIN=.+' "$ENV_FILE"; then
    if grep -qE '^BREWFORGE_PROXY_NETWORK=.+' "$ENV_FILE"; then
      echo "docker-compose.proxy.yml"
    else
      echo "docker-compose.prod.yml"
    fi
  else
    echo "docker-compose.yml"
  fi
}

ensure_proxy_network() {
  local proxy_net
  proxy_net="$(grep -E '^BREWFORGE_PROXY_NETWORK=' "$ENV_FILE" | head -n 1 | cut -d'=' -f2- | tr -d '[:space:]')"
  [ -n "$proxy_net" ] || return 0
  if ! "${DOCKER_CMD[@]}" network inspect "$proxy_net" >/dev/null 2>&1; then
    error "External proxy Docker network '${proxy_net}' (from BREWFORGE_PROXY_NETWORK in .env) does not exist. Check 'docker network ls'."
  fi
}

cmd_vps() {
  pull_latest_repo false
  ensure_docker
  info "Starting BrewForge Production VPS Setup (PostgreSQL 16 + HTTPS)"

  local domain="" display_domain=""
  if [ ! -f "$ENV_FILE" ] || ! grep -qE '^BREWFORGE_DOMAIN=.+' "$ENV_FILE"; then
    local raw_domain cleaned_domain proxy_net secret_key pg_pass
    read -r -p "Enter your domain (e.g. brew.yourdomain.com): " raw_domain
    cleaned_domain="$(strip_domain_url "$raw_domain")"
    [ -n "$cleaned_domain" ] || error "Domain cannot be empty."

    if ! domain="$(to_punycode "$cleaned_domain")"; then
      error "Domain '${cleaned_domain}' contains non-ASCII characters (umlauts), and neither idn2, node, nor python3 is installed to convert it to Punycode. Install python3 or idn2, or enter the Punycode domain (xn--...) directly."
    fi
    if has_non_ascii "$cleaned_domain"; then
      display_domain="$cleaned_domain"
      info "Converted IDN domain '${cleaned_domain}' to Punycode '${domain}' for TLS, CORS, and QR compatibility."
    fi

    read -r -p "Existing reverse-proxy Docker network (leave empty to use bundled Caddy on 80/443): " proxy_net
    proxy_net="$(printf '%s' "$proxy_net" | tr -d '[:space:]')"

    secret_key="$(random_hex 32)"
    pg_pass="$(random_hex 24)"

    cat > "$ENV_FILE" <<EOF
# Generated by deploy.sh (VPS Production)
BREWFORGE_DOMAIN=${domain}
BREWFORGE_SECRET_KEY=${secret_key}
POSTGRES_PASSWORD=${pg_pass}
EOF
    if [ -n "$proxy_net" ]; then
      printf 'BREWFORGE_PROXY_NETWORK=%s\n' "$proxy_net" >> "$ENV_FILE"
    fi
    chmod 600 "$ENV_FILE"
    ok "Created secure .env (chmod 600) with random secrets."
  else
    info "Using existing .env configuration."
    local existing_domain cleaned_existing normalized_domain
    existing_domain="$(grep -E '^BREWFORGE_DOMAIN=' "$ENV_FILE" | head -n 1 | cut -d'=' -f2-)"
    cleaned_existing="$(strip_domain_url "$existing_domain")"
    if has_non_ascii "$cleaned_existing"; then
      if normalized_domain="$(to_punycode "$cleaned_existing")"; then
        display_domain="$cleaned_existing"
        update_env_var "BREWFORGE_DOMAIN" "$normalized_domain"
        info "Converted existing IDN domain '${cleaned_existing}' in .env to Punycode '${normalized_domain}'."
      else
        warn "BREWFORGE_DOMAIN in .env contains non-ASCII characters ('${cleaned_existing}'). Consider converting it to Punycode (xn--...)."
      fi
    elif [ -n "$cleaned_existing" ] && [ "$cleaned_existing" != "$existing_domain" ]; then
      normalized_domain="$(to_punycode "$cleaned_existing")"
      update_env_var "BREWFORGE_DOMAIN" "$normalized_domain"
      info "Normalized BREWFORGE_DOMAIN in .env to '${normalized_domain}'."
    fi
  fi

  local compose_file
  compose_file="$(active_compose_file)"

  if [ "$compose_file" = "docker-compose.proxy.yml" ]; then
    ensure_proxy_network
  elif command -v ufw >/dev/null 2>&1; then
    if sudo ufw status 2>/dev/null | grep -qi "inactive"; then
      read -r -p "Configure UFW firewall (allow SSH, 80, 443)? [y/N] " fw
      if [[ "${fw:-N}" =~ ^[Yy]$ ]]; then
        sudo ufw allow OpenSSH
        sudo ufw allow 80/tcp
        sudo ufw allow 443/tcp
        sudo ufw allow 443/udp
        sudo ufw --force enable
        ok "UFW firewall configured."
      fi
    fi
  fi

  info "Building and starting production containers (${compose_file})..."
  "${DOCKER_CMD[@]}" compose -f "$compose_file" up -d --build --remove-orphans

  domain="$(grep -E '^BREWFORGE_DOMAIN=' "$ENV_FILE" | head -n 1 | cut -d'=' -f2-)"
  ok "BrewForge VPS stack is up!"
  echo ""
  echo "  URL          : https://${domain}"
  if [ -n "$display_domain" ]; then
    echo "  IDN URL      : https://${display_domain}"
  fi
  if [ "$compose_file" = "docker-compose.proxy.yml" ]; then
    local proxy_net_val
    proxy_net_val="$(grep -E '^BREWFORGE_PROXY_NETWORK=' "$ENV_FILE" | head -n 1 | cut -d'=' -f2-)"
    echo "  Proxy mode   : external network '${proxy_net_val}' (upstream: brewforge:8000)"
  fi
  echo "  Health check : https://${domain}/api/health"
  echo "  Update later : ./deploy.sh update"
  echo "  Backup DB    : ./deploy.sh backup"
  echo ""
}

cmd_local() {
  pull_latest_repo false
  ensure_docker
  info "Starting BrewForge Local / LAN Docker Setup (Single Container + SQLite)"

  if [ ! -f "$ENV_FILE" ]; then
    local lan_ip port secret_key public_url
    lan_ip="$(detect_lan_ip)"
    read -r -p "Host port [8000]: " port
    port="${port:-8000}"
    read -r -p "Public LAN base URL for QR codes [http://${lan_ip}:${port}]: " public_url
    public_url="${public_url:-http://${lan_ip}:${port}}"
    secret_key="$(random_hex 32)"

    cat > "$ENV_FILE" <<EOF
# Generated by deploy.sh (Local / LAN)
BREWFORGE_PORT=${port}
BREWFORGE_SECRET_KEY=${secret_key}
BREWFORGE_PUBLIC_BASE_URL=${public_url}
BREWFORGE_AUTH_ENABLED=true
BREWFORGE_SEED_DEMO_DATA=false
EOF
    chmod 600 "$ENV_FILE"
    ok "Created local .env."
  else
    info "Using existing .env configuration."
  fi

  info "Building and starting single-container BrewForge..."
  "${DOCKER_CMD[@]}" compose -f docker-compose.yml up -d --build

  local port
  port="$(grep -E '^BREWFORGE_PORT=' "$ENV_FILE" | head -n 1 | cut -d'=' -f2- || echo 8000)"
  port="${port:-8000}"
  ok "BrewForge is running!"
  echo ""
  echo "  Local URL    : http://localhost:${port}"
  echo "  Health check : http://localhost:${port}/api/health"
  echo "  Update later : ./deploy.sh update"
  echo "  Backup DB    : ./deploy.sh backup"
  echo ""
}

cmd_update() {
  pull_latest_repo true
  ensure_docker
  local compose_file
  compose_file="$(active_compose_file)"
  if [ "$compose_file" = "docker-compose.proxy.yml" ]; then
    ensure_proxy_network
  fi
  info "Rebuilding stack (${compose_file})..."
  "${DOCKER_CMD[@]}" compose -f "$compose_file" up -d --build --remove-orphans
  ok "BrewForge updated cleanly."
}

cmd_backup() {
  ensure_docker
  mkdir -p "$BACKUP_DIR"
  local ts compose_file
  ts="$(date +%Y-%m-%d_%H%M)"
  compose_file="$(active_compose_file)"

  if [ "$compose_file" = "docker-compose.prod.yml" ] || [ "$compose_file" = "docker-compose.proxy.yml" ]; then
    local out="$BACKUP_DIR/brewforge_pg_${ts}.sql.gz"
    info "Dumping PostgreSQL database to ${out}..."
    "${DOCKER_CMD[@]}" compose -f "$compose_file" exec -T postgres \
      pg_dump -U brewforge brewforge | gzip > "$out"
    ok "Backup saved: ${out}"
  else
    local out="$BACKUP_DIR/brewforge_sqlite_${ts}.sqlite3"
    info "Copying SQLite database to ${out}..."
    "${DOCKER_CMD[@]}" cp brewforge:/data/brewforge.sqlite3 "$out"
    ok "Backup saved: ${out}"
  fi
}

cmd_logs() {
  ensure_docker
  "${DOCKER_CMD[@]}" compose -f "$(active_compose_file)" logs -f --tail=100
}

cmd_status() {
  ensure_docker
  "${DOCKER_CMD[@]}" compose -f "$(active_compose_file)" ps
}

case "$MODE" in
  vps)    cmd_vps ;;
  local)  cmd_local ;;
  update) cmd_update ;;
  backup) cmd_backup ;;
  logs)   cmd_logs ;;
  status) cmd_status ;;
  *)
    cat <<EOF
BrewForge Deployment Helper

Usage: ./deploy.sh <command>

Commands:
  vps      Guided production VPS setup (Docker + PostgreSQL 16 + Caddy HTTPS)
  local    Guided local / LAN single-container Docker setup (SQLite)
  update   Pull latest commits from GitHub and rebuild the active stack
  backup   Create a timestamped database backup in ./backups/
  logs     Follow container logs
  status   Show running container status
EOF
    ;;
esac
