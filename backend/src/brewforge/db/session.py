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


def _add_missing_columns(
    sync_conn: Connection,
    inspector: Any,
    tables: set[str],
    table_name: str,
    columns: list[tuple[str, str]],
) -> None:
    if table_name not in tables:
        return
    existing = {col["name"] for col in inspector.get_columns(table_name)}
    for col_name, col_ddl in columns:
        if col_name not in existing:
            sync_conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_ddl}"))


def _ensure_incremental_columns(sync_conn: Connection) -> None:
    """Safely add newly introduced columns on existing SQLite/PostgreSQL/MySQL production databases."""
    import secrets

    from brewforge.services.rating_guard import generate_lot_code

    inspector = inspect(sync_conn)
    tables = set(inspector.get_table_names())

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "users",
        [("role", "VARCHAR(24) NOT NULL DEFAULT 'braumeister'")],
    )

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "app_settings",
        [
            ("landing_show_brewery", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("landing_show_about", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("landing_show_brews", "BOOLEAN NOT NULL DEFAULT FALSE"),
            ("landing_show_historical_brews", "BOOLEAN NOT NULL DEFAULT FALSE"),
            ("brew_number_start", "INTEGER NOT NULL DEFAULT 1"),
            ("brew_number_start_locked", "BOOLEAN NOT NULL DEFAULT FALSE"),
        ],
    )

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "equipment",
        [
            ("mash_water_ratio_l_per_kg", "FLOAT NOT NULL DEFAULT 3.5"),
            ("mash_tun_diameter_cm", "FLOAT"),
            ("mash_tun_height_cm", "FLOAT"),
            ("boil_kettle_diameter_cm", "FLOAT"),
            ("boil_kettle_height_cm", "FLOAT"),
        ],
    )

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "recipes",
        [
            ("secondary_water_profile_id", "INTEGER"),
            ("water_blend_ratio_pct", "FLOAT NOT NULL DEFAULT 0.0"),
            ("water_description", "VARCHAR(240) NOT NULL DEFAULT ''"),
            ("priming_agent", "VARCHAR(40) NOT NULL DEFAULT 'haushaltszucker'"),
            ("carbonation_temp_c", "FLOAT NOT NULL DEFAULT 20.0"),
            ("fermentation_days", "INTEGER"),
            ("fermentation_temp_c", "FLOAT"),
            ("maturation_days", "INTEGER"),
            ("maturation_temp_c", "FLOAT"),
            ("actual_grain_delta_kg", "FLOAT"),
            ("actual_grain_notes", "VARCHAR(240) NOT NULL DEFAULT ''"),
            ("actual_mash_water_l", "FLOAT"),
            ("actual_extra_mash_water_l", "FLOAT"),
            ("actual_sparge_water_l", "FLOAT"),
            ("actual_mid_boil_min", "INTEGER"),
            ("actual_mid_boil_volume_l", "FLOAT"),
            ("actual_mid_boil_plato", "FLOAT"),
            ("actual_boil_time_min", "INTEGER"),
            ("actual_top_up_water_l", "FLOAT"),
        ],
    )

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "brews",
        [
            ("rating_qr_key", "VARCHAR(32) NOT NULL DEFAULT ''"),
            ("rating_verification_mode", "VARCHAR(24) NOT NULL DEFAULT 'label_or_qr'"),
            ("rating_challenge_type", "VARCHAR(24) NOT NULL DEFAULT 'lot'"),
            ("bottle_lot_code", "VARCHAR(32) NOT NULL DEFAULT ''"),
            ("best_before_date", "DATE"),
            ("rating_challenge_prompt", "VARCHAR(240) NOT NULL DEFAULT ''"),
            ("rating_challenge_answer", "VARCHAR(120) NOT NULL DEFAULT ''"),
            ("secondary_water_profile_id", "INTEGER"),
            ("water_blend_ratio_pct", "FLOAT NOT NULL DEFAULT 0.0"),
            ("water_description", "VARCHAR(240) NOT NULL DEFAULT ''"),
            ("fermentation_days", "INTEGER"),
            ("fermentation_temp_c", "FLOAT"),
            ("maturation_days", "INTEGER"),
            ("maturation_temp_c", "FLOAT"),
            ("actual_grain_delta_kg", "FLOAT"),
            ("actual_grain_notes", "VARCHAR(240) NOT NULL DEFAULT ''"),
            ("actual_mash_water_l", "FLOAT"),
            ("actual_extra_mash_water_l", "FLOAT"),
            ("actual_sparge_water_l", "FLOAT"),
            ("actual_mid_boil_min", "INTEGER"),
            ("actual_mid_boil_volume_l", "FLOAT"),
            ("actual_mid_boil_plato", "FLOAT"),
            ("actual_boil_time_min", "INTEGER"),
            ("actual_top_up_water_l", "FLOAT"),
        ],
    )

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "yeasts",
        [("aroma_profile", "VARCHAR(240) NOT NULL DEFAULT ''")],
    )
    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "recipe_yeasts",
        [("aroma_profile", "VARCHAR(240) NOT NULL DEFAULT ''")],
    )
    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "brew_yeasts",
        [("aroma_profile", "VARCHAR(240) NOT NULL DEFAULT ''")],
    )

    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "recipe_malts",
        [("mash_step_index", "INTEGER")],
    )
    _add_missing_columns(
        sync_conn,
        inspector,
        tables,
        "brew_malts",
        [("mash_step_index", "INTEGER")],
    )

    mash_step_additions = [
        ("infusion_water_l_override", "FLOAT"),
        ("decoction_rest_temp_c", "FLOAT"),
        ("decoction_rest_min", "INTEGER"),
        ("decoction_form", "VARCHAR(24) NOT NULL DEFAULT 'dickmaische'"),
        ("decoction_share_override_pct", "FLOAT"),
        ("grain_share_pct", "FLOAT"),
        ("malt_target", "VARCHAR(24) NOT NULL DEFAULT 'hauptmaische'"),
    ]
    _add_missing_columns(sync_conn, inspector, tables, "recipe_mash_steps", mash_step_additions)
    _add_missing_columns(sync_conn, inspector, tables, "brew_mash_steps", mash_step_additions)

    if "brews" in tables:
        # Backfill empty QR keys & Lot codes for pre-existing brews
        rows = sync_conn.execute(
            text("SELECT id, brew_number, rating_qr_key, bottle_lot_code FROM brews")
        ).fetchall()
        for row in rows:
            brew_id, brew_num, qr_key, lot_code = row[0], row[1], row[2], row[3]
            if not (qr_key or "").strip() or not (lot_code or "").strip():
                sync_conn.execute(
                    text(
                        "UPDATE brews SET rating_qr_key = :qr, bottle_lot_code = :lot WHERE id = :id"
                    ),
                    {
                        "qr": (qr_key or "").strip() or secrets.token_urlsafe(8),
                        "lot": (lot_code or "").strip() or generate_lot_code(int(brew_num or brew_id)),
                        "id": brew_id,
                    },
                )


db_manager = DatabaseManager()
