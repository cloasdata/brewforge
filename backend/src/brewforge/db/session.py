from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Any

from sqlalchemy import event, inspect, text
from sqlalchemy.engine import Connection, make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from brewforge.config import settings
from brewforge.db.base import Base


def build_engine(database_url: str | None = None, echo: bool | None = None) -> AsyncEngine:
    """Creates a dialect-aware SQLAlchemy AsyncEngine.

    Supports SQLite (`sqlite+aiosqlite://...`), PostgreSQL (`postgresql+asyncpg://...`),
    MySQL/MariaDB (`mysql+aiomysql://...`), and other SQLAlchemy dialects.
    """
    url_str = database_url or settings.database_url
    url = make_url(url_str)
    backend = url.get_backend_name()

    engine_kwargs: dict[str, Any] = {
        "echo": settings.database_echo if echo is None else echo,
        "future": True,
    }

    if backend == "sqlite":
        engine_kwargs["connect_args"] = {"check_same_thread": False}
        if url.database in (None, "", ":memory:"):
            engine_kwargs["poolclass"] = StaticPool
    else:
        engine_kwargs["pool_pre_ping"] = True
        engine_kwargs["pool_size"] = 10
        engine_kwargs["max_overflow"] = 20

    engine = create_async_engine(url_str, **engine_kwargs)

    if backend == "sqlite":

        @event.listens_for(engine.sync_engine, "connect")
        def _enable_sqlite_fks(dbapi_connection: Any, _connection_record: Any) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


class DatabaseManager:
    """Encapsulates engine and session factory for clean dependency injection and testing."""

    def __init__(self, database_url: str | None = None, echo: bool | None = None) -> None:
        self.database_url = database_url or settings.database_url
        self.engine: AsyncEngine = build_engine(self.database_url, echo=echo)
        self.session_factory: async_sessionmaker[AsyncSession] = async_sessionmaker(
            bind=self.engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )

    @property
    def dialect_name(self) -> str:
        return make_url(self.database_url).get_backend_name()

    async def create_tables(self) -> None:
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.run_sync(_ensure_incremental_columns)

    async def dispose(self) -> None:
        await self.engine.dispose()

    async def session_dependency(self) -> AsyncGenerator[AsyncSession, None]:
        async with self.session_factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise


def _ensure_incremental_columns(sync_conn: Connection) -> None:
    """Safely add newly introduced columns on existing SQLite/PostgreSQL/MySQL databases."""
    inspector = inspect(sync_conn)
    if "app_settings" in inspector.get_table_names():
        existing = {col["name"] for col in inspector.get_columns("app_settings")}
        additions = [
            ("landing_show_brewery", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("landing_show_about", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("landing_show_brews", "BOOLEAN NOT NULL DEFAULT FALSE"),
        ]
        for col_name, col_ddl in additions:
            if col_name not in existing:
                sync_conn.execute(text(f"ALTER TABLE app_settings ADD COLUMN {col_name} {col_ddl}"))


db_manager = DatabaseManager()
