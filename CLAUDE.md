# CLAUDE.md

@AGENTS.md

## Claude Code Quick Reference

- **Project Skill:** Load `.claude/skills/brewforge-dev/SKILL.md` for step-by-step checklists when adding new backend endpoints, SQLAlchemy models, brewing calculations, or frontend pages.
- **Verify before every commit:**
  1. `ruff check backend/src backend/tests`
  2. `pytest backend -v`
  3. `npm --prefix frontend run build`
- **Local Dev:** `./start.sh` (Linux/macOS) or `.\start.ps1` (Windows).
- **Single-Container Serving Note:** When touching `backend/src/brewforge/main.py`, keep `content_disposition_type="inline"` and `HttpMethod.HEAD` support on `serve_spa` so browsers render the SPA and uptime checks succeed.
