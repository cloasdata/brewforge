# BrewForge — Agent & Contributor Guide

This file is the canonical engineering reference for human contributors and AI coding agents working on **BrewForge**.

## 1. Architecture Overview

BrewForge is a self-hosted Client/Server brewing workbench built as a monorepo:

- **Backend (`backend/src/brewforge/`):** Python 3.11+, [Litestar](https://litestar.dev/), SQLAlchemy 2.0 Async, Pydantic v2, Alembic.
  - **Database-agnostic by design:** Must work identically on **SQLite (`aiosqlite`)**, **PostgreSQL (`asyncpg`)**, and **MariaDB/MySQL (`aiomysql`)**. Never use dialect-specific SQL or column types when portable SQLAlchemy constructs exist.
  - **Normalized core domain:** `Recipe` (reusable, lockable 1:N template) → `Brew` (numbered batch with snapshots, live brew-day measurements, fermentation readings, and public QR token).
- **Frontend (`frontend/src/`):** React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, TanStack Query, Recharts, `qrcode.react`.
  - **Bilingual UI (DE / EN):** All user-facing UI text uses `useI18n()` (`dict` + `tr("Deutsch", "English")`).
  - **5 Live Color Palettes + Dark Mode:** Controlled via CSS custom properties on `html[data-palette="..."]` (`mono` default, `copper`, `nordic`, `bordeaux`, `sage`) and `html.dark`.
- **Single-Container Production Delivery:** Multi-stage `Dockerfile` builds `frontend/dist` and serves it inline (`content_disposition_type="inline"`) from Litestar via `BREWFORGE_STATIC_DIR=/app/static`.

## 2. Repository Map

```text
backend/src/brewforge/
├── api/          # Litestar Controllers (recipes, brews, ingredients, equipment, calendar, crm, tastings, public, auth, mcp, system, dashboard, health)
├── db/           # Async engine/session factory, DeclarativeBase, optional demo seeding
├── models/       # SQLAlchemy 2.0 ORM models
├── schemas/      # Pydantic v2 request/response DTOs
├── services/     # Pure brewing physics (brewing_math.py), brewing_review.py, calculation_service.py, recipe/brew/dashboard services
├── config.py     # Pydantic Settings (BREWFORGE_* env vars)
├── main.py       # App factory, auth middleware, SPA static handler
└── security.py   # scrypt password hashing + HS256 JWT helpers

frontend/src/
├── api/          # Typed fetch wrapper (client.ts), TypeScript interfaces (types.ts), TanStack Query hooks (hooks.ts)
├── components/   # Layout.tsx, SetupWizardModal.tsx, ui/primitives.tsx, workspace/* tabs
├── context/      # AuthContext, I18nContext (DE/EN), PwaContext, ThemeContext (Light/Dark + 5 palettes)
├── i18n/         # de.ts, en.ts
├── pages/        # Route-level pages (including public /p/:token and /t/:token)
└── utils/        # brewing.ts (EBC hex, locale-aware formatNum/formatDate), image.ts (client-side resize to Data URL)
```

## 3. Non-Negotiable Engineering Invariants

1. **English Code, Bilingual UI:**
   - All source code, identifiers, comments, docstrings, OpenAPI tags, scripts, and docs MUST be written in **English**.
   - All React UI text MUST support both German and English via `useI18n()` (`dict` + `tr(de, en)`).
   - Keep existing API JSON field names and enum string literals backwards-compatible unless performing a planned migration.
2. **Database Agnosticism & Production Data Preservation:**
   - All models inherit from `Base` (`backend/src/brewforge/db/base.py`).
   - Avoid SQLite-only or Postgres-only SQL functions; verify new schemas work with both `sqlite+aiosqlite` and `postgresql+asyncpg` (covered automatically by CI).
   - **Live production databases exist:** Never drop/reset user data on upgrade. Every new column or table MUST include a portable, idempotent incremental migration in `backend/src/brewforge/db/session.py` (`_ensure_incremental_columns`) with safe defaults and coverage in `backend/tests/test_migrations.py`.
3. **Brewing Physics Integrity (`services/brewing_math.py`):**
   - Preserve dual calculation modes: `target_og` ↔ `free_grain` and `target_ibu` ↔ `grams` (with seamless value carry-over on mode switches).
   - Underlet water (`underlet_water_l`) acts as negative sparge water in mash/sparge balance.
   - Whirlpool hops account for stand time and temperature isomerization (`whirlpool_temp_c`).
   - Every math change MUST include unit tests in `backend/tests/test_brewing_math.py`.
4. **Security & Privacy Guarantees:**
   - **Public Beer Profiles (`/api/public/brews/{token}`, `/p/:token`)** MUST NEVER expose grain bills, hop weights, schedules, or costs.
   - **Blind Tastings (`/api/public/tastings/{token}`, `/t/:token`)** MUST NEVER leak beer names or brew numbers while `is_blind=True` and `is_revealed=False`.
   - **Locked Recipes (`is_locked=True`)** reject mutations with HTTP `423 Locked` (except unlocking via `{"is_locked": false}`).
   - **MCP Endpoint (`/mcp`)** stays disabled by default (`AppSettings.mcp_enabled=False` → `403 Forbidden`) until explicitly enabled by the user.
5. **Theming & Printing:**
   - Primary buttons and active sidebar items MUST use palette CSS variables (`var(--bf-primary)`, `var(--bf-primary-fg)`, `var(--bf-sidebar-*)`) — never hardcode brand colors.
   - Always pair light-mode text/backgrounds with readable `dark:` classes.
   - Printable routes (`/sude/:id/bericht`, `/sude/:id/steckbrief`, `/verkostungen/:id/zettel`) must stay high-contrast light-on-white under `@media print` and hide interactive controls with `print:hidden`.

## 4. Development & Verification Commands

Run all three checks before committing:

```bash
# 1. Backend linting (must pass with 0 errors)
ruff check backend/src backend/tests

# 2. Backend unit & API tests (SQLite in-memory)
pytest backend -v

# 3. Frontend strict TypeScript check & production build
npm --prefix frontend run build
```

Local dev launcher:
- Windows: `.\start.ps1`
- Linux / macOS: `./start.sh`

GitHub Actions CI (`.github/workflows/ci.yml`) runs `backend`, `frontend`, and a full `docker` build + live smoke test against both **SQLite** and **PostgreSQL 16**.

## 5. Git & Contribution Hygiene

- Never commit `.env`, `*.sqlite3`, `.venv/`, `node_modules/`, or `frontend/dist/`.
- Keep commits focused with clear English commit messages.
- Update `docs/DEPLOYMENT.md` or `README.md` whenever adding new environment variables (`BREWFORGE_*`) or deployment requirements.
