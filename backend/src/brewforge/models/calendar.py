from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from brewforge.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from brewforge.models.brew import Brew
    from brewforge.models.recipe import Recipe


class BrewCalendarEvent(TimestampMixin, Base):
    """Brew calendar event (festival, tasting, competition) with lead-time reminder, consumption & feedback."""

    __tablename__ = "brew_calendar_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    event_type: Mapped[str] = mapped_column(String(30), nullable=False, default="fest")
    event_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    lead_time_weeks: Mapped[int] = mapped_column(Integer, nullable=False, default=8)
    planned_volume_l: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    is_recurring_yearly: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    recipe_id: Mapped[int | None] = mapped_column(
        ForeignKey("recipes.id", ondelete="SET NULL"), nullable=True
    )
    brew_id: Mapped[int | None] = mapped_column(
        ForeignKey("brews.id", ondelete="SET NULL"), nullable=True
    )

    # Post-event tracking: consumption & guest feedback
    consumed_volume_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    guests_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    feedback_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    feedback_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    recipe: Mapped[Recipe | None] = relationship("Recipe", lazy="selectin")
    brew: Mapped[Brew | None] = relationship("Brew", lazy="selectin")
