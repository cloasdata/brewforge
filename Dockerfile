# =============================================================================
# BrewForge – Multi-Stage Single-Container Image (React Frontend + Litestar API)
# =============================================================================

# --- Stage 1: Build React / Vite Frontend ---
FROM node:22-alpine AS frontend-builder
WORKDIR /build/frontend

COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci --no-audit --no-fund

COPY frontend/ ./
RUN npm run build

# --- Stage 2: Python Litestar Runtime + Served SPA ---
FROM python:3.12-slim AS runtime
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    BREWFORGE_STATIC_DIR=/app/static \
    BREWFORGE_DATABASE_URL=sqlite+aiosqlite:////data/brewforge.sqlite3 \
    BREWFORGE_AUTH_ENABLED=true \
    BREWFORGE_SEED_DEMO_DATA=false

COPY backend/pyproject.toml backend/alembic.ini ./
COPY backend/src ./src
COPY backend/alembic ./alembic

RUN pip install --no-cache-dir ".[postgres,mysql]" \
    && mkdir -p /data

COPY --from=frontend-builder /build/frontend/dist /app/static

EXPOSE 8000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)"

CMD ["uvicorn", "brewforge.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
