from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from brewforge.schemas.calculations import BrewCalculationsSchema
from brewforge.schemas.recipe import (
    EfficiencyMode,
    HopItemInput,
    HopItemRead,
    IbuFormula,
    IbuMode,
    LauterMethod,
    MaltItemInput,
    MaltItemRead,
    MashStepInput,
    MashStepRead,
    MiscItemInput,
    MiscItemRead,
    OgMode,
    WaterAdditionInput,
    WaterAdditionRead,
    YeastItemInput,
    YeastItemRead,
)

BrewStatus = Literal["geplant", "brautag", "gaerung", "reifung", "abgefuellt", "verbraucht"]
ReadingType = Literal["plato", "brix", "sg"]
PrimingAgent = Literal["haushaltszucker", "traubenzucker", "speise", "zwangskarbonisierung"]
RatingVerificationMode = Literal["label_or_qr", "qr_only", "open", "closed"]
RatingChallengeType = Literal["lot", "best_before", "bottled_date", "custom"]


class FermentationEntryCreate(BaseModel):
    measured_at: datetime | None = None
    reading_type: ReadingType = "plato"
    raw_value: float = Field(ge=0.0, le=50.0)
    temp_c: float = Field(default=20.0, ge=-5.0, le=45.0)
    notes: str = ""


class FermentationEntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    measured_at: datetime
    reading_type: ReadingType
    raw_value: float
    temp_c: float
    notes: str


class BrewCreate(BaseModel):
    recipe_id: int | None = None
    brew_number: int | None = Field(default=None, ge=1, le=999999)
    name: str = Field(min_length=1, max_length=160)
    style: str = ""
    equipment_id: int | None = None
    water_profile_id: int | None = None
    secondary_water_profile_id: int | None = None
    water_blend_ratio_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    water_description: str = Field(default="", max_length=240)
    target_volume_l: float = Field(default=20.0, ge=1.0, le=5000.0)
    og_mode: OgMode = "target_og"
    target_og_plato: float = Field(default=12.5, ge=1.0, le=40.0)
    ibu_mode: IbuMode = "target_ibu"
    target_ibu: float = Field(default=28.0, ge=0.0, le=200.0)
    boil_time_min: int = Field(default=60, ge=0, le=240)
    mash_water_ratio_l_per_kg: float = Field(default=3.5, ge=1.5, le=10.0)
    efficiency_mode: EfficiencyMode = "manual"
    lauter_method: LauterMethod = "fly_sparge"
    target_co2_g_l: float = Field(default=5.0, ge=1.0, le=10.0)
    priming_agent: PrimingAgent = "haushaltszucker"
    fermentation_days: int | None = Field(default=None, ge=1, le=365)
    fermentation_temp_c: float | None = Field(default=None, ge=-2.0, le=45.0)
    maturation_days: int | None = Field(default=None, ge=0, le=730)
    maturation_temp_c: float | None = Field(default=None, ge=-2.0, le=35.0)
    brewed_at: datetime | None = None
    notes: str = ""


class BrewUpdate(BaseModel):
    brew_number: int | None = Field(default=None, ge=1, le=999999)
    name: str | None = Field(default=None, min_length=1, max_length=160)
    style: str | None = None
    label_image_url: str | None = None
    is_public_profile: bool | None = None
    rating_verification_mode: RatingVerificationMode | None = None
    rating_challenge_type: RatingChallengeType | None = None
    bottle_lot_code: str | None = Field(default=None, max_length=32)
    best_before_date: date | None = None
    rating_challenge_prompt: str | None = Field(default=None, max_length=240)
    rating_challenge_answer: str | None = Field(default=None, max_length=120)
    status: BrewStatus | None = None
    recipe_id: int | None = None
    equipment_id: int | None = None
    water_profile_id: int | None = None
    secondary_water_profile_id: int | None = None
    water_blend_ratio_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    water_description: str | None = Field(default=None, max_length=240)

    target_volume_l: float | None = Field(default=None, ge=1.0, le=5000.0)
    og_mode: OgMode | None = None
    target_og_plato: float | None = Field(default=None, ge=1.0, le=40.0)
    ibu_mode: IbuMode | None = None
    target_ibu: float | None = Field(default=None, ge=0.0, le=200.0)
    ibu_formula: IbuFormula | None = None

    boil_time_min: int | None = Field(default=None, ge=0, le=240)
    mash_water_ratio_l_per_kg: float | None = Field(default=None, ge=1.5, le=10.0)
    mash_efficiency_pct: float | None = Field(default=None, ge=20.0, le=100.0)
    efficiency_mode: EfficiencyMode | None = None
    lauter_method: LauterMethod | None = None
    evaporation_rate_l_per_h: float | None = Field(default=None, ge=0.0, le=50.0)
    trub_loss_l: float | None = Field(default=None, ge=0.0, le=50.0)
    underlet_water_l: float | None = Field(default=None, ge=0.0, le=500.0)
    grain_absorption_l_per_kg: float | None = Field(default=None, ge=0.0, le=3.0)
    cooling_shrinkage_pct: float | None = Field(default=None, ge=0.0, le=15.0)
    whirlpool_isomerization_min: float | None = Field(default=None, ge=0.0, le=120.0)
    heating_rate_c_per_min: float | None = Field(default=None, ge=0.1, le=10.0)
    energy_cost: float | None = Field(default=None, ge=0.0)
    target_co2_g_l: float | None = Field(default=None, ge=1.0, le=10.0)
    fermentation_days: int | None = Field(default=None, ge=1, le=365)
    fermentation_temp_c: float | None = Field(default=None, ge=-2.0, le=45.0)
    maturation_days: int | None = Field(default=None, ge=0, le=730)
    maturation_temp_c: float | None = Field(default=None, ge=-2.0, le=35.0)
    grain_temp_c: float | None = Field(default=None, ge=-5.0, le=50.0)
    mash_in_target_temp_c: float | None = Field(default=None, ge=30.0, le=85.0)

    # Brew day data & live log
    brewed_at: datetime | None = None
    actual_grain_delta_kg: float | None = Field(default=None, ge=-500.0, le=500.0)
    actual_grain_notes: str | None = Field(default=None, max_length=240)
    actual_mash_water_l: float | None = Field(default=None, ge=0.0, le=5000.0)
    actual_extra_mash_water_l: float | None = Field(default=None, ge=0.0, le=5000.0)
    actual_sparge_water_l: float | None = Field(default=None, ge=0.0, le=5000.0)
    measured_pre_boil_volume_l: float | None = None
    measured_pre_boil_plato: float | None = None
    actual_mid_boil_min: int | None = Field(default=None, ge=1, le=240)
    actual_mid_boil_volume_l: float | None = Field(default=None, ge=0.0, le=5000.0)
    actual_mid_boil_plato: float | None = Field(default=None, ge=0.0, le=45.0)
    actual_boil_time_min: int | None = Field(default=None, ge=0, le=300)
    actual_top_up_water_l: float | None = Field(default=None, ge=0.0, le=5000.0)
    measured_post_boil_volume_l: float | None = None
    measured_og_plato: float | None = None
    measured_mash_ph: float | None = None
    measured_energy_amount: float | None = Field(default=None, ge=0.0)
    svp_fg_plato: float | None = None
    brew_day_notes: str | None = None
    live_checklist_json: str | None = None

    # Bottling data
    bottled_at: datetime | None = None
    bottled_volume_l: float | None = None
    measured_fg_plato: float | None = None
    bottling_temp_c: float | None = Field(default=None, ge=0.0, le=35.0)
    priming_agent: PrimingAgent | None = None
    speise_og_plato: float | None = None

    notes: str | None = None
    tasting_notes: str | None = None
    rating: int | None = Field(default=None, ge=1, le=5)

    malts: list[MaltItemInput] | None = None
    hops: list[HopItemInput] | None = None
    yeasts: list[YeastItemInput] | None = None
    miscs: list[MiscItemInput] | None = None
    mash_steps: list[MashStepInput] | None = None
    water_additions: list[WaterAdditionInput] | None = None


class BrewSummaryRead(BaseModel):
    id: int
    brew_number: int
    public_token: str
    is_public_profile: bool
    recipe_id: int | None
    recipe_name: str | None
    name: str
    style: str
    label_image_url: str
    status: BrewStatus
    target_volume_l: float
    og_plato: float
    ibu: float
    color_ebc: float
    color_ebc_min: float
    color_ebc_max: float
    abv_pct: float
    cost_per_liter_eur: float
    review_score: int
    brewed_at: datetime | None
    bottled_at: datetime | None
    rating: int | None
    inventory_deducted: bool
    equipment_name: str | None
    created_at: datetime
    updated_at: datetime


class BrewDetailRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brew_number: int
    public_token: str
    is_public_profile: bool
    rating_qr_key: str
    rating_verification_mode: RatingVerificationMode
    rating_challenge_type: RatingChallengeType
    bottle_lot_code: str
    best_before_date: date | None = None
    rating_challenge_prompt: str
    rating_challenge_answer: str
    recipe_id: int | None
    recipe_name: str | None = None
    name: str
    style: str
    label_image_url: str
    status: BrewStatus
    equipment_id: int | None
    water_profile_id: int | None
    secondary_water_profile_id: int | None = None
    water_blend_ratio_pct: float = 0.0
    water_description: str = ""

    target_volume_l: float
    og_mode: OgMode
    target_og_plato: float
    ibu_mode: IbuMode
    target_ibu: float
    ibu_formula: IbuFormula

    boil_time_min: int
    mash_water_ratio_l_per_kg: float
    mash_efficiency_pct: float
    efficiency_mode: EfficiencyMode = "manual"
    lauter_method: LauterMethod = "fly_sparge"
    evaporation_rate_l_per_h: float
    trub_loss_l: float
    underlet_water_l: float
    grain_absorption_l_per_kg: float
    cooling_shrinkage_pct: float
    whirlpool_isomerization_min: float
    heating_rate_c_per_min: float
    energy_cost: float
    target_co2_g_l: float
    fermentation_days: int | None = None
    fermentation_temp_c: float | None = None
    maturation_days: int | None = None
    maturation_temp_c: float | None = None
    grain_temp_c: float
    mash_in_target_temp_c: float
    inventory_deducted: bool

    brewed_at: datetime | None
    actual_grain_delta_kg: float | None = None
    actual_grain_notes: str = ""
    actual_mash_water_l: float | None = None
    actual_extra_mash_water_l: float | None = None
    actual_sparge_water_l: float | None = None
    measured_pre_boil_volume_l: float | None
    measured_pre_boil_plato: float | None
    actual_mid_boil_min: int | None = None
    actual_mid_boil_volume_l: float | None = None
    actual_mid_boil_plato: float | None = None
    actual_boil_time_min: int | None = None
    actual_top_up_water_l: float | None = None
    measured_post_boil_volume_l: float | None
    measured_og_plato: float | None
    measured_mash_ph: float | None
    measured_energy_amount: float | None
    svp_fg_plato: float | None
    brew_day_notes: str
    live_checklist_json: str

    bottled_at: datetime | None
    bottled_volume_l: float | None
    measured_fg_plato: float | None
    bottling_temp_c: float
    priming_agent: str
    speise_og_plato: float | None

    notes: str
    tasting_notes: str
    rating: int | None

    created_at: datetime
    updated_at: datetime

    malts: list[MaltItemRead]
    hops: list[HopItemRead]
    yeasts: list[YeastItemRead]
    miscs: list[MiscItemRead]
    mash_steps: list[MashStepRead]
    water_additions: list[WaterAdditionRead]
    fermentation_entries: list[FermentationEntryRead]

    calculations: BrewCalculationsSchema


class ProfileAttributeSchema(BaseModel):
    """Explicitly opted-in Beer Profile attribute parsed via [[Text]] or [[Label: Text]] syntax."""

    label: str | None = None
    value: str


class PublicBeerProfileRead(BaseModel):
    """Public beer profile for QR codes – excludes private recipe details."""

    public_token: str
    brew_number: int
    name: str
    style: str
    status: BrewStatus = "abgefuellt"
    label_image_url: str
    brewery_name: str
    brewery_tagline: str
    brewery_location: str
    brewery_logo_url: str
    brewed_at: datetime | None
    bottled_at: datetime | None
    planned_bottling_date: date | None = None
    planned_ready_date: date | None = None
    best_before_date: date | None = None
    og_plato: float
    abv_pct: float
    kcal_per_100ml: float
    total_ibu: float
    color_ebc: float
    color_ebc_min: float
    color_ebc_max: float
    target_co2_g_l: float
    aroma_tags: list[str]
    profile_attributes: list[ProfileAttributeSchema] = Field(default_factory=list)
    water_balance_label: str | None = None
    water_description: str = ""
    tasting_notes: str
    serving_temp_label: str
    rating_count: int = 0
    avg_overall_score: float | None = None
    # Bottle-in-hand verification status (never exposes expected answer or QR key!)
    rating_verification_mode: RatingVerificationMode = "label_or_qr"
    rating_challenge_type: RatingChallengeType = "lot"
    rating_challenge_prompt_de: str = ""
    rating_challenge_prompt_en: str = ""
    rating_unlocked_by_qr: bool = False
    rating_attempts_remaining: int = 5
    rating_locked_seconds: int = 0


class DashboardStatsRead(BaseModel):
    total_recipes: int
    total_brews: int
    brews_by_status: dict[str, int]
    total_brewed_liters: float
    current_year: int
    current_year_brewed_liters: float
    current_year_brew_count: int
    avg_efficiency_pct: float | None
    avg_og_plato: float | None
    avg_abv_pct: float | None
    low_stock_items: list[dict[str, object]]
    recent_brews: list[BrewSummaryRead]
    efficiency_history: list[dict[str, object]]
