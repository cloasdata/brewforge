from __future__ import annotations

from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from brewforge.db.base import Base, TimestampMixin


class User(TimestampMixin, Base):
    """User account for authenticated LAN and VPS deployments."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_admin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # Role: braumeister (full read/write admin) | braugeselle (read-only apprentice)
    role: Mapped[str] = mapped_column(String(24), nullable=False, default="braumeister")
