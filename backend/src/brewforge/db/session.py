from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Any

from sqlalchemy import event
from sqlalchemy.engine import make_url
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


db_manager = DatabaseManager()
