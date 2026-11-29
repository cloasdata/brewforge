from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central application configuration (configurable via environment variables or .env)."""

    model_config = SettingsConfigDict(
        env_prefix="BREWFORGE_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "BrewForge"
    app_version: str = "0.3.0"
    debug: bool = False

    # SQLAlchemy async URL – defaults to SQLite, swappable for PostgreSQL / MySQL / MariaDB
    database_url: str = "sqlite+aiosqlite:///./brewforge.sqlite3"
    database_echo: bool = False

    # Authentication (enabled by default – for LAN & VPS)
    auth_enabled: bool = True
    secret_key: str = "brewforge-dev-secret-change-in-production-please"
    token_expire_hours: int = 24 * 14  # 14 days for convenient use on brew day / mobile devices

    # Public base URL for QR codes (e.g. https://brew.example.com) – empty = current browser origin
    public_base_url: str = ""

    # Optional: directory containing the built frontend (for single-container Docker)
    static_dir: str = ""

    # Demo data seeding on startup is optional (default false – loadable via setup/settings)
    seed_demo_data: bool = False

    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]


settings = Settings()
