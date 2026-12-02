from __future__ import annotations

from sqlalchemy import Boolean, Integer
from sqlalchemy.orm import Mapped, mapped_column

from brewforge.db.base import Base, TimestampMixin


class AppSettings(TimestampMixin, Base):
    """Persistent feature flags & setup status of the instance (singleton row)."""

    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    crm_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    mcp_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    wizard_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    landing_show_brewery: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    landing_show_about: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    landing_show_brews: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    landing_show_historical_brews: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # One-time configurable starting brew number (e.g. when migrating from Kleiner Brauhelfer)
    brew_number_start: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    brew_number_start_locked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
