from __future__ import annotations

from sqlalchemy import Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from brewforge.db.base import Base, TimestampMixin


class Supplier(TimestampMixin, Base):
    """Supplier / maltster / shop for brewing ingredients (prepared for future catalog scraping)."""

    __tablename__ = "suppliers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    website_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    catalog_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    country: Mapped[str] = mapped_column(String(60), nullable=False, default="Deutschland")
    email: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")


class BreweryProfile(TimestampMixin, Base):
    """Master data & branding for the brewery (including Open Brewery DB metadata)."""

    __tablename__ = "brewery_profile"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False, default="Meine Hausbrauerei")
    tagline: Mapped[str] = mapped_column(String(220), nullable=False, default="Handwerklich gebraut mit BrewForge")
    brewer_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    location: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    street: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    postal_code: Mapped[str] = mapped_column(String(24), nullable=False, default="")
    state_province: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    country: Mapped[str] = mapped_column(String(80), nullable=False, default="Germany")
    phone: Mapped[str] = mapped_column(String(50), nullable=False, default="")
    brewery_type: Mapped[str] = mapped_column(String(30), nullable=False, default="nano")
    website: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    founded_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    openbrewerydb_id: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    openbrewerydb_opt_in: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Base64 data URL (PNG/SVG/WebP/JPG) or image URL – database-agnostic
    logo_data_url: Mapped[str] = mapped_column(Text, nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
