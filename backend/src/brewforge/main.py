from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from litestar import HttpMethod, Litestar, Request, Response, route
from litestar.config.cors import CORSConfig
from litestar.di import Provide
from litestar.exceptions import (
    NotAuthorizedException,
    NotFoundException,
    PermissionDeniedException,
)
from litestar.openapi import OpenAPIConfig
from litestar.openapi.plugins import ScalarRenderPlugin, SwaggerRenderPlugin
from litestar.response import File
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.api import (
    AuthController,
    BreweryController,
    BrewsController,
    CalculatorsController,
    CalendarController,
    CrmController,
    DashboardController,
    EquipmentController,
    HealthController,
    IngredientsController,
    McpController,
    PublicController,
    RecipesController,
    SuppliersController,
    SystemController,
    TastingsController,
)
from brewforge.config import settings
from brewforge.db.seed import seed_demo_data_if_empty
from brewforge.db.session import DatabaseManager, db_manager
from brewforge.models import User
from brewforge.security import decode_access_token
from brewforge.services.og_preview import build_og_metadata, inject_og_tags

PUBLIC_PREFIXES = (
    "/api/health",
    "/api/auth/status",
    "/api/auth/setup",
    "/api/auth/login",
    "/api/public/",
    "/schema",
)


def _is_protected_path(path: str) -> bool:
    if not path.startswith(("/api", "/mcp")):
        return False
    return not any(path == p or path.startswith(p) for p in PUBLIC_PREFIXES)


def _is_braugeselle_allowed(method: str, path: str) -> bool:
    """Strict read-only & privacy policy for the `braugeselle` role."""
    norm = path.rstrip("/") or "/"
    upper_method = method.upper()

    # Blocked areas: CRM, MCP, user management, recipe JSON export, OpenBreweryDB & system mutations
    if norm == "/api/crm" or norm.startswith("/api/crm/"):
        return False
    if norm == "/mcp" or norm.startswith("/mcp/"):
        return False
    if norm == "/api/auth/users" or norm.startswith("/api/auth/users/"):
        return False
    if norm.startswith("/api/recipes/") and norm.endswith("/export"):
        return False
    if norm.startswith("/api/brewery/openbrewerydb"):
        return False
    if norm.startswith("/api/system/") and norm != "/api/system/settings":
        return False

    if upper_method in ("GET", "HEAD", "OPTIONS"):
        return True

    # Stateless calculators & self-service password change are permitted for Braugeselle
    if upper_method == "POST":
        if norm.startswith("/api/calculators/"):
            return True
        if norm == "/api/auth/change-password":
            return True

    return False


_STATIC_MIME_TYPES: dict[str, str] = {
    ".html": "text/html",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
}


def _build_spa_handlers(static_dir: Path) -> list[Any]:
    root = static_dir.resolve()
    index_html = root / "index.html"

    async def _serve_spa_impl(
        request: Request[Any, Any, Any],
        session: AsyncSession,
        clean_path: str,
    ) -> File | Response[str]:
        if clean_path == "api" or clean_path.startswith(("api/", "mcp", "schema")):
            raise NotFoundException(detail="Ressource nicht gefunden.")
        if clean_path:
            candidate = (root / clean_path).resolve()
            if candidate.is_file() and (root == candidate or root in candidate.parents):
                mime = _STATIC_MIME_TYPES.get(candidate.suffix.lower())
                return File(
                    path=candidate,
                    media_type=mime,
                    content_disposition_type="inline",
                )

        # Inject rich Open Graph / WhatsApp link previews for landing, beer profiles & tastings
        if clean_path in ("", "login") or clean_path.startswith(("p/", "t/")):
            meta = await build_og_metadata(session, request, clean_path)
            if meta is not None:
                rendered = inject_og_tags(index_html.read_text(encoding="utf-8"), meta)
                return Response(
                    content=rendered,
                    media_type="text/html",
                    headers={
                        "Content-Disposition": "inline",
                        "Cache-Control": "no-cache",
                    },
                )

        return File(
            path=index_html,
            media_type="text/html",
            content_disposition_type="inline",
        )

    @route(
        "/",
        http_method=[HttpMethod.GET, HttpMethod.HEAD],
        include_in_schema=False,
    )
    async def serve_spa_root(
        request: Request[Any, Any, Any],
        session: AsyncSession,
    ) -> File | Response[str]:
        return await _serve_spa_impl(request, session, "")

    @route(
        "/{path:path}",
        http_method=[HttpMethod.GET, HttpMethod.HEAD],
        include_in_schema=False,
    )
    async def serve_spa_path(
        request: Request[Any, Any, Any],
        session: AsyncSession,
        path: str,
    ) -> File | Response[str]:
        return await _serve_spa_impl(request, session, path.lstrip("/"))

    return [serve_spa_root, serve_spa_path]


def create_app(
    database_url: str | None = None,
    seed_demo_data: bool | None = None,
    auth_enabled: bool | None = None,
    static_dir: str | None = None,
) -> Litestar:
    """Factory for the Litestar application (production, single-container Docker & tests)."""
    manager = DatabaseManager(database_url=database_url) if database_url else db_manager
    should_seed = settings.seed_demo_data if seed_demo_data is None else seed_demo_data
    enforce_auth = settings.auth_enabled if auth_enabled is None else auth_enabled
    resolved_static = settings.static_dir if static_dir is None else static_dir

    async def auth_before_request(request: Request[Any, Any, Any]) -> None:
        if not enforce_auth:
            request.state.auth_role = "braumeister"
            return
        if not _is_protected_path(request.url.path):
            return
        header = request.headers.get("authorization", "")
        token = header[7:].strip() if header.lower().startswith("bearer ") else ""
        payload = decode_access_token(token) if token else None
        if payload is None or not payload.get("sub"):
            raise NotAuthorizedException(detail="Anmeldung erforderlich.")

        try:
            user_id = int(payload["sub"])
        except (TypeError, ValueError) as exc:
            raise NotAuthorizedException(detail="Ungültiges Sitzungstoken.") from exc

        async with manager.session_factory() as auth_session:
            user = await auth_session.get(User, user_id)

        if user is None:
            raise NotAuthorizedException(detail="Benutzerkonto nicht mehr aktiv.")

        effective_role = (
            "braumeister"
            if (user.role == "braumeister" or user.is_admin)
            else "braugeselle"
        )
        request.state.auth_user = payload
        request.state.auth_user_id = user.id
        request.state.auth_role = effective_role

        if effective_role != "braumeister" and not _is_braugeselle_allowed(
            request.method, request.url.path
        ):
            raise PermissionDeniedException(
                detail="Keine Berechtigung – diese Aktion erfordert die Rolle Braumeister."
            )

    @asynccontextmanager
    async def lifespan(app: Litestar) -> AsyncGenerator[None, None]:
        app.state.db_manager = manager
        app.state.auth_enabled = enforce_auth
        await manager.create_tables()
        if should_seed:
            async with manager.session_factory() as session:
                await seed_demo_data_if_empty(session)
                await session.commit()
        try:
            yield
        finally:
            await manager.dispose()

    cors_config = CORSConfig(
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
        allow_credentials=True,
    )

    openapi_config = OpenAPIConfig(
        title="BrewForge API",
        version=settings.app_version,
        description=(
            "Modern server/client API for Kleiner Brauhelfer "
            "(Python Litestar + SQLAlchemy 2.0 Async – Auth, MCP, QR Beer Profile & Energy Estimation)."
        ),
        render_plugins=[ScalarRenderPlugin(), SwaggerRenderPlugin()],
    )

    handlers: list[Any] = [
        HealthController,
        AuthController,
        PublicController,
        SystemController,
        BreweryController,
        SuppliersController,
        DashboardController,
        EquipmentController,
        IngredientsController,
        RecipesController,
        BrewsController,
        CalculatorsController,
        CalendarController,
        CrmController,
        TastingsController,
        McpController,
    ]

    if resolved_static:
        static_path = Path(resolved_static)
        if static_path.is_dir() and (static_path / "index.html").is_file():
            handlers.extend(_build_spa_handlers(static_path))

    return Litestar(
        route_handlers=handlers,
        dependencies={"session": Provide(manager.session_dependency)},
        before_request=auth_before_request,
        cors_config=cors_config,
        openapi_config=openapi_config,
        lifespan=[lifespan],
        debug=settings.debug,
    )


app = create_app()
