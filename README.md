# BrewForge

<p align="center">
  <img src="frontend/public/brewforge-logo.jpg" alt="BrewForge Logo" width="120" style="border-radius: 20px;" />
</p>

<p align="center">
  <strong>Self-hosted, modern brewing workbench for homebrewers, brew clubs, and nanobreweries.</strong><br/>
  A ground-up Client/Server re-architecture inspired by <a href="https://kleiner-brauhelfer.de/">Kleiner Brauhelfer</a>, built with <strong>Python Litestar</strong>, <strong>SQLAlchemy 2.0 Async</strong>, and <strong>React 19 + TypeScript</strong>.
</p>

<p align="center">
  <a href="https://github.com/cloasdata/brewforge/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/cloasdata/brewforge/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-18181b?style=flat-square" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/python-3.11%2B-3776ab?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" />
  <img src="https://img.shields.io/badge/backend-Litestar%20%2B%20SQLAlchemy%202.0-18181b?style=flat-square" alt="Litestar + SQLAlchemy" />
  <img src="https://img.shields.io/badge/frontend-React%2019%20%2B%20Tailwind%20v4-2563eb?style=flat-square&logo=react&logoColor=white" alt="React 19 + Tailwind v4" />
  <img src="https://img.shields.io/badge/deploy-Single%20Docker%20Container-2496ed?style=flat-square&logo=docker&logoColor=white" alt="Docker Ready" />
</p>

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Dashboard — Light Mode (Stainless Monochrome)</strong><br/>
      <img src="docs/screenshots/dashboard-light.png" alt="BrewForge Dashboard (Light Mode)" />
    </td>
    <td width="50%">
      <strong>Recipe Editor — Dark Mode (Dual OG/IBU &amp; Drag-and-Drop)</strong><br/>
      <img src="docs/screenshots/recipe-editor-dark.png" alt="BrewForge Recipe Editor (Dark Mode)" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Brew Calendar — Lead-Time Reminders &amp; Schedule</strong><br/>
      <img src="docs/screenshots/calendar-light.png" alt="BrewForge Brew Calendar" />
    </td>
    <td width="50%">
      <strong>Public QR Beer Profile &amp; Guest Rating (No Login)</strong><br/>
      <img src="docs/screenshots/public-beer-profile.png" alt="BrewForge Public QR Beer Profile" />
    </td>
  </tr>
</table>

---

## Why BrewForge?

Most modern brewery platforms (such as commercial SaaS ERPs like BrewerSync) focus on wholesale B2B portals, excise tax filings, keg deposit accounting, and subscription lock-in. **BrewForge takes the opposite approach:**

- **100% Self-Hosted & Database-Agnostic:** Runs in a single Docker container on your home server, Raspberry Pi, or cloud VPS with **SQLite**, **PostgreSQL**, or **MariaDB/MySQL** — zero subscriptions, full ownership of your data.
- **Brewing Physics First:** Normalized `Recipe` (1:N) → `Brew` model, underlet/foundation water (*Vorlagewasser*), whirlpool temperature & stand-time isomerization, infusion & decoction mash schedules, min/max ingredient specification ranges, vessel-based energy consumption estimation, and an automated brewing review engine.
- **Built for Sharing & Tasting:** Seasonal brewing calendar with advance lead-time reminders, public QR-code beer profiles (`/p/<token>`) that never leak recipe secrets, blind & open tasting sessions with QR smartphone voting (`/t/<token>`) and printable A4 cut-out paper ballots.
- **Modular & Clean:** Optional CRM/Orders and an explicitly toggleable MCP endpoint (`POST /mcp`, disabled by default) stay out of your way until you want them. Five built-in color palettes (default: clean Monochrome Steel) in Light & Dark modes.

---

## Key Features

### Recipe Design & Normalized Brew Tracking
- **1:N Recipe-to-Brew Normalization:** Reusable, lockable recipe templates (`Recipe`, with JSON import/export) spawn numbered brews (`Brew #1, #2, …`) with automatic batch-size scaling.
- **Dual Calculation Modes:**
  - **Gravity:** `Target OG (°P & %)` or `Free Grain Bill (kg)` with seamless value carry-over on mode switch.
  - **Bitterness:** `Target IBU (% share)` or `Free Hop Dosage (g or g/L)` with Tinseth / Rager formulas and whirlpool isomerization (`temp °C` + `stand time`).
- **Min/Max Specification Ranges:** Track realistic malt color (EBC), hop alpha acid (%), and yeast attenuation (%) spreads to see true color, IBU, and ABV bands.
- **Drag-and-Drop Ingredient Palette:** Filterable stock palette with instant auto-save and live recalculation.

### Equipment Physics, Water & Energy
- **Real Mash Tun Physics:** Supports **underlet water** (foundation water below the false bottom treated as negative sparge water), grain absorption, trub loss, evaporation rate, and cooling shrinkage.
- **Advanced Mash Schedules:** Temperature, infusion (boiling water calculation), and decoction steps with ramp-time timelines.
- **Water Chemistry & Automated Review:** Residual alkalinity, SO₄²⁻/Cl⁻ balance, mash pH estimation, carbonation (sugar, dextrose, Speise, keg pressure), plus a live 0–100 Brewing Review checking enzyme diastatic power, kettle overflow risk, and bottle-bomb CO₂ limits.
- **Energy & Heating Cost Modeling:** Estimates kWh/fuel consumption and cost per brew from kettle geometry and heat source (`Electric`, `LPG/Propane`, `Solid Fuel`), with optional actual meter logging.

### Brew Day, Calendar, Tastings & Public QR Experience
- **Live Brew Day & A4 Sudbericht:** Interactive step timer, persistent brew-day checklist, fermentation tracking (Plato, Brix with refractometer correction, SG), and print-ready A4 brew sheets.
- **Seasonal Brewing Calendar:** Schedule festivals, competitions, and tastings with advance lead-time reminders (e.g., *Bock Beer Tasting in February* with 16 weeks lead time triggers a brew reminder in October), visualize planned/ready brews, and record event consumption & guest feedback.
- **Blind & Open Tastings (QR + Paper Ballots):**
  - Run structured tastings with anonymous sample codes (`Probe A/B/C`) and 1-click reveal.
  - Collect guest scores via **scannable QR codes** (`/t/<token>`, zero login, zero name leaks in blind mode) **or** print A4 cut-out paper tasting ballots (`/verkostungen/:id/zettel`).
- **Public QR Beer Profile (`/p/<token>`):** Shareable tasting card for drinkers showing ABV, OG, EBC color gradient, IBU scale, aroma profile, serving temp — **never exposing grain bills or hop schedules** — plus an inline guest rating form.
- **Brewery Profile & Open Brewery DB:** Store custom brewery branding/logos and prepare/check submissions for [Open Brewery DB](https://www.openbrewerydb.org/).

### Operations, Security & AI Integration
- **Built-in Authentication:** Password-protected (`scrypt` + HS256 JWT) for both LAN and public VPS deployments, with first-run admin setup and an optional guided Setup Wizard.
- **Bilingual UI (DE / EN) & 5 Color Palettes + Dark Mode:** Switch language live between German and English (including public QR pages) and choose between *Stainless Monochrome* (default), *Graphite & Copper*, *Nordic Steel & Gold*, *Bordeaux & Slate*, and *Sage & Limestone* in Light, Dark, or System mode.
- **Installable PWA:** Install directly on desktop, Android, or iOS over HTTPS (ready for future TWA/Capacitor Android packaging).
- **Opt-in MCP Server (`POST /mcp`):** Disabled by default (`403 Forbidden`); when explicitly enabled in Settings, AI assistants can query recipes, inventory, brews, and run calculations over JSON-RPC with Bearer authentication.

---

## Architecture

```text
┌───────────────────────────────────────────────────────────────────┐
│                      Single Docker Container                      │
│                                                                   │
│  ┌──────────────────────────────┐  ┌───────────────────────────┐  │
│  │  React 19 + TypeScript SPA   │  │  Python Litestar API      │  │
│  │  Vite • Tailwind v4 • PWA    │◄►│  Pydantic v2 • JWT • MCP  │  │
│  │  TanStack Query • Recharts   │  │  SQLAlchemy 2.0 Async     │  │
│  └──────────────────────────────┘  └─────────────┬─────────────┘  │
└──────────────────────────────────────────────────┼────────────────┘
                                                   ▼
                           SQLite (default) │ PostgreSQL │ MariaDB/MySQL
```

| Layer | Technology |
| :--- | :--- |
| **Backend API** | Python 3.11+, [Litestar](https://litestar.dev/), Pydantic v2, Uvicorn |
| **Database Layer** | SQLAlchemy 2.0 Async + Alembic (SQLite via `aiosqlite`, PostgreSQL via `asyncpg`, MySQL/MariaDB via `aiomysql`) |
| **Frontend Client** | React 19, TypeScript, Vite 6, Tailwind CSS v4, TanStack Query, Recharts, `qrcode.react` |
| **Deployment** | Multi-stage single-container `Dockerfile`, `docker-compose.yml`, production VPS stack (`docker-compose.prod.yml` + Caddy automatic HTTPS) |

---

## Quick Start

> **Looking for a complete step-by-step guide to pushing to GitHub and deploying to a Linux VPS or local machine?**  
> Read the dedicated **[GitHub & Deployment Guide (docs/DEPLOYMENT.md)](docs/DEPLOYMENT.md)**.

### Option 1: Single-Container Docker (Fastest — Local / Home Server)

```bash
git clone https://github.com/cloasdata/brewforge.git
cd brewforge
./deploy.sh local          # Linux / macOS  (Windows: .\deploy.ps1 -Mode local)
```

Open **http://localhost:8000** in your browser. On first visit, create your admin account (and optionally load sample recipes, equipment, and ingredients).

### Option 2: Production Linux VPS (Docker + PostgreSQL + Automatic HTTPS)

1. Point a DNS `A` record (e.g. `brew.yourdomain.com`) to your VPS IP address.
2. Clone the repository on your VPS and run the guided installer:

```bash
git clone https://github.com/cloasdata/brewforge.git /opt/brewforge
cd /opt/brewforge
chmod +x deploy.sh
./deploy.sh vps
```

The script automatically installs Docker if missing, generates strong random secrets in `.env`, optionally configures UFW (`80`/`443`), and launches BrewForge + PostgreSQL 16 + Caddy (automatic Let's Encrypt HTTPS). Future updates and database backups are one command each (`./deploy.sh update` / `./deploy.sh backup`).

### Option 3: Local Development (Windows / Linux / macOS)

One-command dev launchers (auto-creates Python `.venv`, installs dependencies, starts backend + frontend, and stops both cleanly on `Ctrl+C`):

```powershell
# Windows (PowerShell)
.\start.ps1
```

```bash
# Linux / macOS
./start.sh
```

Or run manually:

```bash
# Backend API (http://127.0.0.1:8000 — OpenAPI docs at /schema/swagger)
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
uvicorn brewforge.main:app --reload

# Frontend Dev Server (http://localhost:5173)
cd frontend
npm install
npm run dev
```

---

## Configuration

All backend settings can be configured via environment variables (or a `.env` file):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `BREWFORGE_DATABASE_URL` | `sqlite+aiosqlite:///./brewforge.sqlite3` | SQLAlchemy async URL (`sqlite+aiosqlite://`, `postgresql+asyncpg://`, `mysql+aiomysql://`) |
| `BREWFORGE_AUTH_ENABLED` | `true` | Require login for private endpoints (public `/p/*` and `/t/*` remain accessible) |
| `BREWFORGE_SECRET_KEY` | *(dev default)* | Secret key used to sign JWT tokens — **must be changed in production** |
| `BREWFORGE_TOKEN_EXPIRE_HOURS` | `336` (14 days) | Session token lifetime |
| `BREWFORGE_PUBLIC_BASE_URL` | *(auto)* | External base URL embedded in generated QR codes (e.g. `https://brew.yourdomain.com`) |
| `BREWFORGE_SEED_DEMO_DATA` | `false` | Auto-seed sample recipes/brews on empty database startup |
| `BREWFORGE_STATIC_DIR` | *(unset)* | Path to built `frontend/dist` for single-container serving |
| `BREWFORGE_CORS_ORIGINS` | `["http://localhost:5173", ...]` | JSON array of allowed CORS origins |

---

## Repository Layout

```text
brewforge/
├── backend/                  # Python Litestar API, SQLAlchemy models, brewing math & tests
│   ├── alembic/              # Database migration setup
│   ├── src/brewforge/        # api/, db/, models/, schemas/, services/
│   └── tests/                # Pytest API, brewing physics & review test suite
├── frontend/                 # React 19 + TypeScript + Tailwind v4 PWA client
│   ├── public/               # Logo, favicon, PWA manifest & service worker
│   └── src/                  # api/, components/, context/, i18n/, pages/, utils/
├── docs/
│   ├── DEPLOYMENT.md         # Step-by-step GitHub Push, VPS & Local Deployment Guide
│   └── screenshots/          # README UI screenshots
├── .claude/skills/           # AI contributor skill (brewforge-dev/SKILL.md)
├── AGENTS.md / CLAUDE.md     # Architecture & engineering conventions for contributors & AI agents
├── deploy.sh / deploy.ps1    # One-command VPS, local Docker, update, backup & push helpers
├── Dockerfile                # Multi-stage single-container production build
├── docker-compose.yml        # Local / LAN quickstart (SQLite or optional PostgreSQL)
├── docker-compose.prod.yml   # VPS production stack (BrewForge + PostgreSQL 16 + Caddy)
├── Caddyfile                 # Automatic HTTPS reverse proxy config
├── start.ps1 / start.sh      # Local dev launcher scripts
└── .github/workflows/ci.yml  # GitHub Actions CI (Ruff, Pytest, TypeScript + Vite build)
```

---

## Testing & Quality Checks

```bash
# Backend linting
ruff check backend/src backend/tests

# Backend unit & API tests
pytest backend -v

# Frontend type-check & production bundle
npm --prefix frontend run build
```

---

## License

Released under the [MIT License](LICENSE).
