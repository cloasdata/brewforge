from __future__ import annotations

from sqlalchemy import Boolean, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from brewforge.db.base import Base, TimestampMixin


class Equipment(TimestampMixin, Base):
    """Brewing equipment profile including underlet water, vessel volumes & heating energy source."""

    __tablename__ = "equipment"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    mash_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False, default=65.0)
    mash_water_ratio_l_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=3.5)
    # Lautering method: fly_sparge | batch_sparge_1 | batch_sparge_2 | no_sparge
    lauter_method: Mapped[str] = mapped_column(String(24), nullable=False, default="fly_sparge")
    evaporation_rate_l_per_h: Mapped[float] = mapped_column(Float, nullable=False, default=3.0)
    trub_loss_l: Mapped[float] = mapped_column(Float, nullable=False, default=1.5)
    # Underlet water in the lauter tun below the false bottom (acts as negative sparge water)
    underlet_water_l: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    grain_absorption_l_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=0.96)
    mash_tun_volume_l: Mapped[float] = mapped_column(Float, nullable=False, default=30.0)
    boil_kettle_volume_l: Mapped[float] = mapped_column(Float, nullable=False, default=35.0)
    # Optional cylindrical vessel geometry for dipstick / fill-height calculations
    mash_tun_diameter_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    mash_tun_height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    boil_kettle_diameter_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    boil_kettle_height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    whirlpool_isomerization_min: Mapped[float] = mapped_column(Float, nullable=False, default=10.0)
    heating_rate_c_per_min: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    cooling_shrinkage_pct: Mapped[float] = mapped_column(Float, nullable=False, default=4.0)

    # Heating energy source: strom | fluessiggas | festbrennstoff
    energy_source: Mapped[str] = mapped_column(String(30), nullable=False, default="strom")
    # Price per unit (electricity: EUR/kWh, LPG: EUR/kg, solid fuel: EUR/kg)
    energy_price_per_unit: Mapped[float] = mapped_column(Float, nullable=False, default=0.35)
    # Thermal system efficiency in % (electricity ~85%, gas ~55%, solid fuel ~35%)
    thermal_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False, default=85.0)
    # Optional fixed-cost fallback (used if automatic energy estimation returns 0)
    energy_cost_per_brew: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
