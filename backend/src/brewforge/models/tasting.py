from __future__ import annotations

import secrets
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Date, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from brewforge.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from brewforge.models.brew import Brew


class TastingSession(TimestampMixin, Base):
    """Tasting session – supports open and blind tastings with reveal & QR guest link."""

    __tablename__ = "tasting_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    public_token: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        unique=True,
        index=True,
        default=lambda: secrets.token_urlsafe(12),
    )
    allow_public_submissions: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    tasted_at: Mapped[date] = mapped_column(Date, nullable=False)
    is_blind: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_revealed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    location: Mapped[str] = mapped_column(String(140), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    entries: Mapped[list[TastingEntry]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="TastingEntry.id",
        lazy="selectin",
    )


class TastingEntry(TimestampMixin, Base):
    """Individual beer evaluation within a tasting session (blind via sample_code or open)."""

    __tablename__ = "tasting_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tasting_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sample_code: Mapped[str] = mapped_column(String(40), nullable=False, default="Probe A")
    brew_id: Mapped[int | None] = mapped_column(
        ForeignKey("brews.id", ondelete="SET NULL"), nullable=True
    )
    beer_name: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    beer_style: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    taster_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")

    appearance_score: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    aroma_score: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    taste_score: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    mouthfeel_score: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    overall_score: Mapped[int] = mapped_column(Integer, nullable=False, default=7)

    aroma_notes: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    off_flavors: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    session: Mapped[TastingSession] = relationship(back_populates="entries")
    brew: Mapped[Brew | None] = relationship("Brew", lazy="selectin")
