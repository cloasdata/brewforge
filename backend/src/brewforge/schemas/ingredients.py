from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MaltBase(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    category: str = Field(default="Basismalz", max_length=50)
    color_ebc: float = Field(default=3.5, ge=0.0, le=2000.0)
    color_ebc_min: float | None = Field(default=None, ge=0.0, le=2000.0)
    color_ebc_max: float | None = Field(default=None, ge=0.0, le=2000.0)
    extract_potential_pct: float = Field(default=80.0, ge=0.0, le=100.0)
    max_share_pct: float = Field(default=100.0, ge=0.0, le=100.0)
    stock_kg: float = Field(default=0.0, ge=0.0)
    price_per_kg: float = Field(default=2.8, ge=0.0)
    supplier_id: int | None = None
    notes: str = ""


class MaltCreate(MaltBase):
    pass


class MaltUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    category: str | None = None
    color_ebc: float | None = Field(default=None, ge=0.0, le=2000.0)
    color_ebc_min: float | None = Field(default=None, ge=0.0, le=2000.0)
    color_ebc_max: float | None = Field(default=None, ge=0.0, le=2000.0)
    extract_potential_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    max_share_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    stock_kg: float | None = Field(default=None, ge=0.0)
    price_per_kg: float | None = Field(default=None, ge=0.0)
    supplier_id: int | None = None
    notes: str | None = None


class MaltRead(MaltBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_name: str = ""
    created_at: datetime
    updated_at: datetime


class HopBase(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    alpha_acid_pct: float = Field(default=6.0, ge=0.0, le=35.0)
    alpha_acid_min: float | None = Field(default=None, ge=0.0, le=35.0)
    alpha_acid_max: float | None = Field(default=None, ge=0.0, le=35.0)
    hop_form: str = Field(default="Pellets", max_length=30)
    hop_type: str = Field(default="Universal", max_length=30)
    harvest_year: int | None = Field(default=None, ge=1990, le=2100)
    stock_g: float = Field(default=0.0, ge=0.0)
    price_per_100g: float = Field(default=5.5, ge=0.0)
    supplier_id: int | None = None
    aroma_notes: str = ""
    notes: str = ""


class HopCreate(HopBase):
    pass


class HopUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    alpha_acid_pct: float | None = Field(default=None, ge=0.0, le=35.0)
    alpha_acid_min: float | None = Field(default=None, ge=0.0, le=35.0)
    alpha_acid_max: float | None = Field(default=None, ge=0.0, le=35.0)
    hop_form: str | None = None
    hop_type: str | None = None
    harvest_year: int | None = None
    stock_g: float | None = Field(default=None, ge=0.0)
    price_per_100g: float | None = Field(default=None, ge=0.0)
    supplier_id: int | None = None
    aroma_notes: str | None = None
    notes: str | None = None


class HopRead(HopBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_name: str = ""
    created_at: datetime
    updated_at: datetime


class YeastBase(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    yeast_type: str = Field(default="Obergärig", max_length=40)
    yeast_form: str = Field(default="Trocken", max_length=30)
    attenuation_pct: float = Field(default=78.0, ge=30.0, le=100.0)
    attenuation_min_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    attenuation_max_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    temp_min_c: float = Field(default=18.0, ge=-5.0, le=50.0)
    temp_max_c: float = Field(default=22.0, ge=-5.0, le=50.0)
    flocculation: str = Field(default="Mittel", max_length=30)
    aroma_profile: str = Field(default="", max_length=240)
    stock_units: float = Field(default=0.0, ge=0.0)
    price_per_unit: float = Field(default=4.5, ge=0.0)
    supplier_id: int | None = None
    notes: str = ""


class YeastCreate(YeastBase):
    pass


class YeastUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    yeast_type: str | None = None
    yeast_form: str | None = None
    attenuation_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    attenuation_min_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    attenuation_max_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    temp_min_c: float | None = None
    temp_max_c: float | None = None
    flocculation: str | None = None
    aroma_profile: str | None = Field(default=None, max_length=240)
    stock_units: float | None = Field(default=None, ge=0.0)
    price_per_unit: float | None = Field(default=None, ge=0.0)
    supplier_id: int | None = None
    notes: str | None = None


class YeastRead(YeastBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_name: str = ""
    created_at: datetime
    updated_at: datetime


class MiscIngredientBase(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    category: str = Field(default="Sonstiges", max_length=50)
    unit: str = Field(default="g", max_length=20)
    extract_potential_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    color_ebc: float = Field(default=0.0, ge=0.0, le=2000.0)
    stock_amount: float = Field(default=0.0, ge=0.0)
    price_per_unit: float = Field(default=0.0, ge=0.0)
    supplier_id: int | None = None
    notes: str = ""


class MiscIngredientCreate(MiscIngredientBase):
    pass


class MiscIngredientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    category: str | None = None
    unit: str | None = None
    extract_potential_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    color_ebc: float | None = Field(default=None, ge=0.0, le=2000.0)
    stock_amount: float | None = Field(default=None, ge=0.0)
    price_per_unit: float | None = Field(default=None, ge=0.0)
    supplier_id: int | None = None
    notes: str | None = None


class MiscIngredientRead(MiscIngredientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_name: str = ""
    created_at: datetime
    updated_at: datetime


class WaterProfileBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    is_default: bool = False
    calcium_mg_l: float = Field(default=75.0, ge=0.0)
    magnesium_mg_l: float = Field(default=18.0, ge=0.0)
    sodium_mg_l: float = Field(default=12.0, ge=0.0)
    sulfate_mg_l: float = Field(default=45.0, ge=0.0)
    chloride_mg_l: float = Field(default=30.0, ge=0.0)
    bicarbonate_mg_l: float = Field(default=220.0, ge=0.0)
    ph: float = Field(default=7.5, ge=4.0, le=10.0)
    notes: str = ""


class WaterProfileCreate(WaterProfileBase):
    pass


class WaterProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    is_default: bool | None = None
    calcium_mg_l: float | None = Field(default=None, ge=0.0)
    magnesium_mg_l: float | None = Field(default=None, ge=0.0)
    sodium_mg_l: float | None = Field(default=None, ge=0.0)
    sulfate_mg_l: float | None = Field(default=None, ge=0.0)
    chloride_mg_l: float | None = Field(default=None, ge=0.0)
    bicarbonate_mg_l: float | None = Field(default=None, ge=0.0)
    ph: float | None = Field(default=None, ge=4.0, le=10.0)
    notes: str | None = None


class WaterProfileRead(WaterProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    carbonate_hardness_dh: float = 0.0
    residual_alkalinity_dh: float = 0.0
    created_at: datetime
    updated_at: datetime
