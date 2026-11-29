---
name: brewforge-dev
description: Step-by-step development playbook for contributing features, fixes, brewing calculations, API endpoints, and bilingual UI pages to BrewForge. Use whenever modifying backend models/services/APIs or frontend pages/components in this repository.
---

# BrewForge Development Playbook

Follow these concrete workflows whenever extending or modifying BrewForge.

## 1. Adding or Modifying a Backend Entity / API Endpoint

1. **ORM Model (`backend/src/brewforge/models/`):**
   - Inherit from `Base` (and `TimestampMixin` if applicable) in `brewforge.db.base`.
   - Use portable SQLAlchemy 2.0 `Mapped[...]` + `mapped_column(...)` types (compatible with SQLite, PostgreSQL, and MySQL/MariaDB).
   - Export new models in `backend/src/brewforge/models/__init__.py` so `Base.metadata.create_all` and Alembic discover them.
2. **Pydantic Schemas (`backend/src/brewforge/schemas/`):**
   - Separate `Create`, `Update` (all optional fields), and `Read` models.
   - Re-export in `backend/src/brewforge/schemas/__init__.py`.
3. **Controller (`backend/src/brewforge/api/`):**
   - Use Litestar `Controller` with concise English OpenAPI `tags`.
   - Register new controllers in `backend/src/brewforge/main.py` (`route_handlers`).
   - If the route should be accessible without authentication (like `/api/public/*`), explicitly verify whether `PUBLIC_PREFIXES` in `main.py` applies; private routes stay protected automatically.
4. **Tests (`backend/tests/`):**
   - Add an end-to-end API test in `backend/tests/test_api.py` covering CRUD, validation, and security boundaries (e.g. recipe lock, blind tasting redaction, auth).

## 2. Adding or Modifying Brewing Physics (`brewing_math.py` / `brewing_review.py`)

1. Keep `backend/src/brewforge/services/brewing_math.py` **pure and stateless** (no DB/session imports) so formulas can be unit-tested in milliseconds and reused by recipes, brews, standalone calculators, and MCP tools.
2. Wire aggregated outputs through `calculation_service.py` and expose typed fields in `schemas/calculations.py` + `frontend/src/api/types.ts`.
3. Add deterministic unit tests in `backend/tests/test_brewing_math.py` or `backend/tests/test_brewing_review.py`.

## 3. Adding or Updating a Frontend Page / Component

1. **Types & Hooks:**
   - Mirror new API payloads in `frontend/src/api/types.ts`.
   - Add TanStack Query hooks (`useQuery` / `useMutation` with targeted `invalidateQueries`) in `frontend/src/api/hooks.ts`. For public unauthenticated endpoints, pass `{ skipAuth: true }`.
2. **Bilingual UI (DE & EN):**
   - Import `useI18n()` from `../context/I18nContext`.
   - Use `dict` for shared enums (`dict.status`, `dict.hopStage`, `dict.energySource`, `dict.common`, etc.) and `tr("Deutscher Text", "English text")` for page-specific copy.
   - Use `formatNum` and `formatDate` from `../utils/brewing` (they follow `document.documentElement.lang` automatically).
3. **Multi-Palette & Dark Mode Styling:**
   - Reuse primitives from `frontend/src/components/ui/primitives.tsx` (`Card`, `CardHeader`, `Button`, `Input`, `Select`, `Field`, `Modal`, `KpiTile`, `BeerColorBadge`).
   - Use palette variables (`bg-[var(--bf-primary)]`, `text-[var(--bf-primary-fg)]`, `var(--bf-accent)`) instead of hardcoded brand hex colors.
   - Always verify readability in both Light and Dark modes (`dark:` variants on custom text/borders/surfaces).
4. **Routing & Navigation:**
   - Register protected routes inside `ProtectedAppShell` in `frontend/src/App.tsx`; public QR routes go outside `ProtectedAppShell`.
   - Add navigation items to the appropriate workflow group (`overview`, `brewing`, `inventory`, `sales`) in `frontend/src/components/Layout.tsx`.

## 4. Pre-Commit Verification Checklist

Run all checks and confirm zero errors before committing:

```bash
ruff check backend/src backend/tests
pytest backend -v
npm --prefix frontend run build
```

When modifying `Dockerfile`, `docker-compose*.yml`, or `main.py` static serving, also confirm:
- `GET /` and `HEAD /` return `200` with `text/html` and `content-disposition: inline`.
- Static assets (e.g. `/brewforge-logo.jpg`) return `200` with their real MIME type, not `index.html`.
- No secrets, `.env`, or local `*.sqlite3` files are staged (`git status`).
