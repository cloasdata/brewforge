#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"

cleanup() {
  echo ""
  echo "Stopping BrewForge services..."
  kill "${BACKEND_PID:-0}" "${FRONTEND_PID:-0}" 2>/dev/null || true
  wait "${BACKEND_PID:-0}" "${FRONTEND_PID:-0}" 2>/dev/null || true
  echo "All services stopped cleanly."
}
trap cleanup EXIT INT TERM

if [ ! -d "$ROOT_DIR/backend/.venv" ]; then
  python3 -m venv "$ROOT_DIR/backend/.venv"
  "$ROOT_DIR/backend/.venv/bin/pip" install -e "$ROOT_DIR/backend[dev]"
fi

if [ ! -d "$ROOT_DIR/frontend/node_modules" ]; then
  npm --prefix "$ROOT_DIR/frontend" install
fi

echo "=== Starting BrewForge ==="
echo "  Backend API : http://127.0.0.1:${BACKEND_PORT}"
echo "  Swagger UI  : http://127.0.0.1:${BACKEND_PORT}/schema/swagger"
echo "  Web Client  : http://localhost:${FRONTEND_PORT}"
echo "  Stop with   : Ctrl + C"

(cd "$ROOT_DIR/backend" && ./.venv/bin/uvicorn brewforge.main:app --reload --host 127.0.0.1 --port "$BACKEND_PORT") &
BACKEND_PID=$!

(cd "$ROOT_DIR/frontend" && npm run dev -- --port "$FRONTEND_PORT") &
FRONTEND_PID=$!

wait
