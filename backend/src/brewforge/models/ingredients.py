from __future__ import annotations

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from brewforge.db.base import Base, TimestampMixin


class Malt(TimestampMixin, Base):
    """Malt inventory item including EBC color range and supplier reference."""

    __tablename__ = "malts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False, unique=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Basismalz")
    color_ebc: Mapped[float] = mapped_column(Float, nullable=False, default=3.5)
    color_ebc_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    color_ebc_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    extract_potential_pct: Mapped[float] = mapped_column(Float, nullable=False, default=80.0)
    max_share_pct: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    stock_kg: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    price_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=2.8)
    supplier_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    supplier = relationship("Supplier", lazy="selectin")


class Hop(TimestampMixin, Base):
    """Hop inventory item including alpha-acid range and supplier reference."""

    __tablename__ = "hops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False, unique=True)
    alpha_acid_pct: Mapped[float] = mapped_column(Float, nullable=False, default=6.0)
    alpha_acid_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    alpha_acid_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    hop_form: Mapped[str] = mapped_column(String(30), nullable=False, default="Pellets")
    hop_type: Mapped[str] = mapped_column(String(30), nullable=False, default="Universal")
    harvest_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    stock_g: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    price_per_100g: Mapped[float] = mapped_column(Float, nullable=False, default=5.5)
    supplier_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    aroma_notes: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    supplier = relationship("Supplier", lazy="selectin")


class Yeast(TimestampMixin, Base):
    """Yeast inventory item including attenuation range and supplier reference."""

    __tablename__ = "yeasts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False, unique=True)
    yeast_type: Mapped[str] = mapped_column(String(40), nullable=False, default="Obergärig")
    yeast_form: Mapped[str] = mapped_column(String(30), nullable=False, default="Trocken")
    attenuation_pct: Mapped[float] = mapped_column(Float, nullable=False, default=78.0)
    attenuation_min_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    attenuation_max_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    temp_min_c: Mapped[float] = mapped_column(Float, nullable=False, default=18.0)
    temp_max_c: Mapped[float] = mapped_column(Float, nullable=False, default=22.0)
    flocculation: Mapped[str] = mapped_column(String(30), nullable=False, default="Mittel")
    aroma_profile: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    stock_units: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    price_per_unit: Mapped[float] = mapped_column(Float, nullable=False, default=4.5)
    supplier_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    supplier = relationship("Supplier", lazy="selectin")


class MiscIngredient(TimestampMixin, Base):
    """Miscellaneous ingredients (sugar, honey, spices, fining agents, fruit)."""

    __tablename__ = "misc_ingredients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False, unique=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Sonstiges")
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="g")
    extract_potential_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    color_ebc: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    stock_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    price_per_unit: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    supplier_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    supplier = relationship("Supplier", lazy="selectin")


class WaterProfile(TimestampMixin, Base):
    """Brewing water profile (source water with ion concentrations in mg/L)."""

    __tablename__ = "water_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    calcium_mg_l: Mapped[float] = mapped_column(Float, nullable=False, default=75.0)
    magnesium_mg_l: Mapped[float] = mapped_column(Float, nullable=False, default=18.0)
    sodium_mg_l: Mapped[float] = mapped_column(Float, nullable=False, default=12.0)
    sulfate_mg_l: Mapped[float] = mapped_column(Float, nullable=False, default=45.0)
    chloride_mg_l: Mapped[float] = mapped_column(Float, nullable=False, default=30.0)
    bicarbonate_mg_l: Mapped[float] = mapped_column(Float, nullable=False, default=220.0)
    ph: Mapped[float] = mapped_column(Float, nullable=False, default=7.5)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
