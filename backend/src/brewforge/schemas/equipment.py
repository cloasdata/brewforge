from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

EnergySource = Literal["strom", "fluessiggas", "festbrennstoff"]
LauterMethod = Literal["fly_sparge", "batch_sparge_1", "batch_sparge_2", "no_sparge"]


class EquipmentBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    is_default: bool = False
    mash_efficiency_pct: float = Field(default=65.0, ge=20.0, le=100.0)
    mash_water_ratio_l_per_kg: float = Field(default=3.5, ge=1.5, le=10.0)
    lauter_method: LauterMethod = "fly_sparge"
    evaporation_rate_l_per_h: float = Field(default=3.0, ge=0.0, le=50.0)
    trub_loss_l: float = Field(default=1.5, ge=0.0, le=50.0)
    underlet_water_l: float = Field(default=0.0, ge=0.0, le=500.0)
    grain_absorption_l_per_kg: float = Field(default=0.96, ge=0.0, le=3.0)
    mash_tun_volume_l: float = Field(default=30.0, ge=1.0, le=5000.0)
    boil_kettle_volume_l: float = Field(default=35.0, ge=1.0, le=5000.0)
    mash_tun_diameter_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    mash_tun_height_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    boil_kettle_diameter_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    boil_kettle_height_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    whirlpool_isomerization_min: float = Field(default=10.0, ge=0.0, le=120.0)
    heating_rate_c_per_min: float = Field(default=1.0, ge=0.1, le=10.0)
    cooling_shrinkage_pct: float = Field(default=4.0, ge=0.0, le=15.0)
    energy_source: EnergySource = "strom"
    energy_price_per_unit: float = Field(default=0.35, ge=0.0, le=50.0)
    thermal_efficiency_pct: float = Field(default=85.0, ge=15.0, le=100.0)
    energy_cost_per_brew: float = Field(default=4.5, ge=0.0)
    notes: str = ""


class EquipmentCreate(EquipmentBase):
    pass


class EquipmentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    is_default: bool | None = None
    mash_efficiency_pct: float | None = Field(default=None, ge=20.0, le=100.0)
    mash_water_ratio_l_per_kg: float | None = Field(default=None, ge=1.5, le=10.0)
    lauter_method: LauterMethod | None = None
    evaporation_rate_l_per_h: float | None = Field(default=None, ge=0.0, le=50.0)
    trub_loss_l: float | None = Field(default=None, ge=0.0, le=50.0)
    underlet_water_l: float | None = Field(default=None, ge=0.0, le=500.0)
    grain_absorption_l_per_kg: float | None = Field(default=None, ge=0.0, le=3.0)
    mash_tun_volume_l: float | None = Field(default=None, ge=1.0, le=5000.0)
    boil_kettle_volume_l: float | None = Field(default=None, ge=1.0, le=5000.0)
    mash_tun_diameter_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    mash_tun_height_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    boil_kettle_diameter_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    boil_kettle_height_cm: float | None = Field(default=None, ge=5.0, le=500.0)
    whirlpool_isomerization_min: float | None = Field(default=None, ge=0.0, le=120.0)
    heating_rate_c_per_min: float | None = Field(default=None, ge=0.1, le=10.0)
    cooling_shrinkage_pct: float | None = Field(default=None, ge=0.0, le=15.0)
    energy_source: EnergySource | None = None
    energy_price_per_unit: float | None = Field(default=None, ge=0.0, le=50.0)
    thermal_efficiency_pct: float | None = Field(default=None, ge=15.0, le=100.0)
    energy_cost_per_brew: float | None = Field(default=None, ge=0.0)
    notes: str | None = None


class EquipmentRead(EquipmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
