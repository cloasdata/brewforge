from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from brewforge.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from brewforge.models.brew import Brew
    from brewforge.models.recipe import Recipe


class Customer(TimestampMixin, Base):
    """Simple, optionally toggleable customer & contact directory (friends, clubs, hospitality)."""

    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    customer_type: Mapped[str] = mapped_column(String(30), nullable=False, default="privat")
    email: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    phone: Mapped[str] = mapped_column(String(50), nullable=False, default="")
    address: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")


class Order(TimestampMixin, Base):
    """Order / inquiry – linked directly to the brew calendar & lead-time reminders."""

    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.id", ondelete="SET NULL"), nullable=True
    )
    customer_name_fallback: Mapped[str] = mapped_column(String(140), nullable=False, default="")
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    recipe_id: Mapped[int | None] = mapped_column(
        ForeignKey("recipes.id", ondelete="SET NULL"), nullable=True
    )
    brew_id: Mapped[int | None] = mapped_column(
        ForeignKey("brews.id", ondelete="SET NULL"), nullable=True
    )
    quantity_l: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    unit_label: Mapped[str] = mapped_column(String(40), nullable=False, default="L")
    due_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    lead_time_weeks: Mapped[int] = mapped_column(Integer, nullable=False, default=6)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="offen")
    price_eur: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    customer: Mapped[Customer | None] = relationship("Customer", lazy="selectin")
    recipe: Mapped[Recipe | None] = relationship("Recipe", lazy="selectin")
    brew: Mapped[Brew | None] = relationship("Brew", lazy="selectin")
