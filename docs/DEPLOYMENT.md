# BrewForge — GitHub & Deployment Guide

This guide walks you step-by-step through:
1. **Pushing your local BrewForge repository to GitHub** (cleanly, without secrets or local databases — manually or via `.\deploy.ps1 -Mode push`).
2. **Deploying BrewForge from GitHub onto a Linux VPS** in one command (`./deploy.sh vps`) with Docker, PostgreSQL 16, and automatic HTTPS via Caddy — including 1-command updates (`./deploy.sh update`) and backups (`./deploy.sh backup`).
3. **Running BrewForge locally** on a home server, Raspberry Pi, or desktop machine (`./deploy.sh local`, `.\deploy.ps1 -Mode local`, or native dev mode).

---

## Quick Script Cheat Sheet

| Goal | Linux / macOS (`deploy.sh`) | Windows PowerShell (`deploy.ps1`) |
| :--- | :--- | :--- |
| **Push to GitHub** | `git push origin main` | `.\deploy.ps1 -Mode push -RepoUrl "https://github.com/cloasdata/brewforge.git"` |
| **Deploy to Linux VPS (HTTPS)** | `./deploy.sh vps` | *(run on VPS via SSH)* |
| **Deploy locally (Docker + LAN QR)** | `./deploy.sh local` | `.\deploy.ps1 -Mode local` |
| **Pull & rebuild update** | `./deploy.sh update` | `.\deploy.ps1 -Mode update` |
| **Backup database** | `./deploy.sh backup` | `.\deploy.ps1 -Mode backup` |
| **Show status / logs** | `./deploy.sh status` / `./deploy.sh logs` | `.\deploy.ps1 -Mode status` |

---

## Part 1: Pushing BrewForge to GitHub

### 1.1 Verify `.gitignore` and clean local artifacts

Before initializing Git, make sure no local SQLite database, `.env` file, `.venv`, or `node_modules` will be committed. BrewForge's `.gitignore` already excludes all of these (`*.sqlite3`, `.env`, `.venv/`, `node_modules/`, `frontend/dist/`).

Open a terminal in your project root (`c:\projects\brewforge`):

```powershell
# Optional: remove any local SQLite test database before first commit
Remove-Item -ErrorAction SilentlyContinue backend\brewforge.sqlite3
```

### 1.2 Initialize Git and create the first commit

```bash
git init -b main
git status
```

Inspect `git status` and confirm that **no** `.env`, `.venv`, `node_modules`, or `*.sqlite3` files are listed. Then commit:

```bash
git add .
git commit -m "Initial release of BrewForge"
```

### 1.3 Create the repository on GitHub and push

1. Go to [github.com/new](https://github.com/new).
2. Name the repository **`brewforge`** (Public or Private — both work for VPS deployment).
3. Leave **"Add a README"**, **".gitignore"**, and **"License"** **unchecked** (they already exist in your local repo).
4. Click **Create repository**, then link and push:

```bash
git remote add origin https://github.com/cloasdata/brewforge.git
git push -u origin main
```

> **Tip (SSH instead of HTTPS):** If you use SSH keys with GitHub, use `git@github.com:cloasdata/brewforge.git` as your remote URL.

Once pushed, the included **GitHub Actions CI workflow** (`.github/workflows/ci.yml`) automatically runs `ruff`, `pytest`, `tsc -b`, and `vite build` on every push and pull request.

### 1.4 Pushing future changes

```bash
git status
git add .
git commit -m "Describe your change"
git push
```

---

## Part 2: Deploying from GitHub to a Linux VPS (Docker + Automatic HTTPS)

This setup gives you a production-ready instance at `https://brew.yourdomain.com` with:
- Automatic Let's Encrypt TLS certificates (via **Caddy**)
- Persistent **PostgreSQL 16** database
- Installable **PWA** on smartphones & tablets
- Public **QR beer profiles** (`/p/<token>`) and **QR tasting ballots** (`/t/<token>`)

### Prerequisites
- A Linux VPS (Ubuntu 22.04/24.04 or Debian 12, 1 GB RAM / 1 vCPU is plenty).
- A domain or subdomain (e.g. `brew.yourdomain.com`) with an **A-Record** (and optional `AAAA` record) pointing to your VPS public IP address.
- Ports **80** and **443** open on your VPS firewall.

### 2.1 Install Docker & Git on the VPS

SSH into your VPS:

```bash
ssh root@<YOUR_VPS_IP>
```

Install Docker Engine + Docker Compose plugin + Git (Ubuntu/Debian):

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git ufw

# Install official Docker Engine
curl -fsSL https://get.docker.com | sudo sh

# Allow your user to run docker without sudo (optional if non-root)
sudo usermod -aG docker $USER
newgrp docker
```

Configure the firewall (UFW):

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
```

### 2.2 Clone BrewForge from GitHub

For a **public** repository:

```bash
sudo mkdir -p /opt/brewforge
sudo chown $USER:$USER /opt/brewforge
git clone https://github.com/cloasdata/brewforge.git /opt/brewforge
cd /opt/brewforge
```

For a **private** repository, create a **read-only Deploy Key** on the VPS:

```bash
ssh-keygen -t ed25519 -C "brewforge-vps" -f ~/.ssh/brewforge_deploy -N ""
cat ~/.ssh/brewforge_deploy.pub
```

Add that public key under **GitHub → Repository → Settings → Deploy keys → Add deploy key** (read-only is sufficient), then clone using:

```bash
GIT_SSH_COMMAND="ssh -i ~/.ssh/brewforge_deploy" git clone git@github.com:cloasdata/brewforge.git /opt/brewforge
cd /opt/brewforge
git config core.sshCommand "ssh -i ~/.ssh/brewforge_deploy"
```

### 2.3 Create the production `.env` file

Generate strong random secrets right on the VPS:

```bash
cat <<EOF > /opt/brewforge/.env
BREWFORGE_DOMAIN=brew.yourdomain.com
BREWFORGE_SECRET_KEY=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 24)
EOF

chmod 600 /opt/brewforge/.env
```

Double-check your domain name inside `.env`:

```bash
cat /opt/brewforge/.env
```

### 2.4 Build and start the production stack

```bash
cd /opt/brewforge
docker compose -f docker-compose.prod.yml up -d --build
```

Check container status and logs:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f caddy brewforge
```

Within ~30 seconds, Caddy automatically obtains a TLS certificate from Let's Encrypt. Open **`https://brew.yourdomain.com`** in your browser and complete the initial admin account setup.

> **Already running Caddy, Nginx, or Traefik on ports 80/443?**  
> Add `BREWFORGE_PROXY_NETWORK=<your_proxy_docker_network>` (e.g. `BREWFORGE_PROXY_NETWORK=matrix_default`) to `/opt/brewforge/.env`. `./deploy.sh vps`, `update`, `backup`, `logs`, and `status` will then automatically use `docker-compose.proxy.yml` (omitting the bundled Caddy container, preserving the same PostgreSQL volumes, and exposing `brewforge:8000` on that Docker network). In your existing Caddyfile, add:
> ```caddyfile
> brew.yourdomain.com {
>     encode zstd gzip
>     reverse_proxy brewforge:8000
> }
> ```

### 2.5 Updating BrewForge on the VPS (from GitHub)

Whenever you push new commits to GitHub, updating your VPS takes two commands:

```bash
cd /opt/brewforge
git pull origin main
docker compose -f docker-compose.prod.yml up -d --build
```

Your PostgreSQL database (`brewforge_pg`) and uploaded data (`brewforge_data`) live in named Docker volumes and remain completely untouched across rebuilds.

### 2.6 Backups & Restore (PostgreSQL)

**Create a timestamped backup:**

```bash
mkdir -p /opt/brewforge/backups
docker compose -f /opt/brewforge/docker-compose.prod.yml exec -T postgres \
  pg_dump -U brewforge brewforge | gzip > /opt/brewforge/backups/brewforge_$(date +%F).sql.gz
```

**Automate daily backups at 03:00 via cron (`crontab -e`):**

```cron
0 3 * * * cd /opt/brewforge && docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U brewforge brewforge | gzip > /opt/brewforge/backups/brewforge_$(date +\%F).sql.gz && find /opt/brewforge/backups -name "*.sql.gz" -mtime +30 -delete
```

**Restore from a backup:**

```bash
gunzip -c /opt/brewforge/backups/brewforge_2026-11-28.sql.gz | \
  docker compose -f /opt/brewforge/docker-compose.prod.yml exec -T postgres \
  psql -U brewforge brewforge
```

---

## Part 3: Local Machine / Home Server / Raspberry Pi Deployment

If you prefer running BrewForge on your own PC, NAS, or Raspberry Pi inside your local network (LAN) without renting a VPS:

### Option A: Local Docker (Single Container + SQLite — Recommended)

```bash
git clone https://github.com/cloasdata/brewforge.git
cd brewforge
```

Create a local `.env` file so QR codes work from smartphones on your Wi-Fi:

```env
BREWFORGE_PORT=8000
BREWFORGE_SECRET_KEY=replace-with-a-random-string
# Use your home server's LAN IP so phones on the same Wi-Fi can scan QR codes:
BREWFORGE_PUBLIC_BASE_URL=http://192.168.178.50:8000
```

Start the container:

```bash
docker compose up -d --build
```

Access BrewForge at **http://localhost:8000** (or **http://192.168.178.50:8000** from phones/tablets on your LAN).

> **Want PostgreSQL locally too?**  
> Run `docker compose --profile postgres up -d --build` and set `BREWFORGE_DATABASE_URL=postgresql+asyncpg://brewforge:brewforge_secret@postgres:5432/brewforge` in `.env`.

> **Backup local SQLite data:**  
> `docker cp brewforge:/data/brewforge.sqlite3 ./brewforge_backup_$(date +%F).sqlite3`

### Option B: Native Local Installation (Without Docker)

Requires **Python 3.11+** and **Node.js 20+**.

- **Windows (PowerShell):**
  ```powershell
  .\start.ps1
  ```
- **Linux / macOS:**
  ```bash
  chmod +x start.sh
  ./start.sh
  ```

Both scripts automatically create the Python virtual environment, install backend and frontend dependencies on first run, start the Litestar API (`:8000`) and Vite UI (`:5173`), and stop both cleanly when you press `Ctrl + C`.

---

## Troubleshooting

| Symptom | Fix |
| :--- | :--- |
| **Caddy fails to get TLS certificate** | Verify your DNS `A` record matches the VPS IP (`dig +short brew.yourdomain.com`) and ports `80`/`443` are open in both UFW and your VPS provider's cloud firewall. |
| **`Bind for 0.0.0.0:80 failed: port is already allocated`** | Another reverse proxy already uses ports `80`/`443`. Set `BREWFORGE_PROXY_NETWORK=<proxy_docker_network>` in `.env` so `./deploy.sh` uses `docker-compose.proxy.yml` without the bundled Caddy container, and forward your domain to `brewforge:8000`. |
| **Domain contains umlauts / non-ASCII characters (IDN)** | Use the Punycode form (`xn--...`) for `BREWFORGE_DOMAIN` and your DNS `A` record. `./deploy.sh vps` automatically converts IDN domains (e.g. `hirtabräu.example.de`) to Punycode. |
| **`permission denied` on `/var/run/docker.sock`** | Run `sudo usermod -aG docker $USER && newgrp docker` (or log out and back in). `./deploy.sh` also falls back to `sudo docker` automatically. |
| **QR codes point to `localhost` instead of domain/LAN IP** | Set `BREWFORGE_PUBLIC_BASE_URL=https://brew.yourdomain.com` (or `http://<LAN-IP>:8000`) in `.env` and restart with `docker compose up -d`. |
| **PWA install button does not appear** | Browsers require **HTTPS** (or `localhost`) for PWA installation. Use the Caddy VPS setup or a local HTTPS reverse proxy (e.g. Tailscale Serve / Caddy) on LAN. |
| **MCP endpoint returns `403 Forbidden`** | By design, MCP is disabled until explicitly enabled under **Settings → Optional Modules → MCP Interface**. |
